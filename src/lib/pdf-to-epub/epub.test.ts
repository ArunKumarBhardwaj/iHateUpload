import { expect, test } from "bun:test";
import { unzipSync, strFromU8 } from "fflate";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";

import { makeLinkedPdf, makePng, makeSamplePdf } from "@/lib/pdf-to-word/fixture";
import type { ConvertDeps } from "@/lib/pdf-to-word";
import type { Block, DocModel } from "@/lib/pdf-to-word/model";

import { convertPdfToEpub, type EpubConvertOptions } from "./convert";
import { splitChapters, writeEpub } from "./epub-writer";

const deps: ConvertDeps = {
  OPS: OPS as unknown as Record<string, number>,
  rasterizeImage: async () => ({ data: makePng(6, 4, [10, 120, 200]), mime: "image/png" }),
  renderJpeg: async () => new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
};

async function convert(data: Uint8Array, options: Partial<EpubConvertOptions> = {}) {
  const pdf = await getDocument({ data, fontExtraProperties: true, standardFontDataUrl: `${process.cwd()}/node_modules/pdfjs-dist/standard_fonts/` }).promise;
  const book = await convertPdfToEpub(pdf as never, "sample", { cover: true, ...options }, deps, () => {});
  return { book, ...open(book.bytes) };
}

function open(bytes: Uint8Array) {
  const files = unzipSync(bytes);
  const text = (path: string) => strFromU8(files[path]);
  return { files, text, opf: text("OEBPS/content.opf") };
}

const heading = (level: number, text: string): Block => ({ type: "p", style: `Heading${level}` as never, runs: [{ text }] });
const para = (text: string, extra: object = {}): Block => ({ type: "p", runs: [{ text }], ...extra });
const modelOf = (blocks: Block[]) => ({ sections: [{ width: 1, height: 1, margins: {} as never, blocks }], header: [], footer: [], notes: [] }) as unknown as DocModel;
const info = { id: "0", modified: new Date(0) };

/** Every path a page, the manifest or the contents points at is in the book, with its id. */
function checkLinks({ files, text }: ReturnType<typeof open>) {
  let checked = 0;
  for (const path of Object.keys(files).filter((f) => /\.(xhtml|ncx|opf)$/.test(f))) {
    for (const m of text(path).matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (/^(https?|mailto|tel):/.test(m[1])) continue;
      const [file, id] = m[1].split("#");
      const target = file ? `OEBPS/${file}` : path;
      expect(files[target], `${path} -> ${m[1]}`).toBeDefined();
      if (id) expect(text(target)).toContain(`id="${id}"`);
      checked++;
    }
  }
  return checked;
}

test("the file type comes first, unpacked, and every file is listed", async () => {
  const { book, files, opf } = await convert(await makeSamplePdf());
  // Offsets the format fixes: the first entry's name at 30, its bytes right after.
  expect(strFromU8(book.bytes.subarray(30, 58))).toBe("mimetypeapplication/epub+zip");
  const listed = [...opf.matchAll(/<item id="[^"]+" href="([^"]+)"/g)].map((m) => `OEBPS/${m[1]}`).sort();
  expect(listed).toEqual(Object.keys(files).filter((f) => f.startsWith("OEBPS/") && !f.endsWith(".opf")).sort());
  expect(opf).toContain('properties="cover-image"');
  expect(opf).toMatch(/dcterms:modified">\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ</);
});

test("text, pictures and headings make it across, and the contents point at them", async () => {
  const made = await convert(await makeSamplePdf());
  const body = Object.keys(made.files).filter((f) => /chapter-/.test(f)).map(made.text).join("");
  for (const words of ["Quarterly Report", "The quick brown fox", "First bullet item", "Pears", "Closing line", "Appendix"]) expect(body).toContain(words);
  expect(body).toMatch(/<img src="images\/image-1\.png"[^>]*\/>/);
  expect(made.text("OEBPS/nav.xhtml")).toContain(">Quarterly Report</a>");
  expect(checkLinks(made)).toBeGreaterThan(5);
});

test("links inside the document still work once it is cut into chapters", async () => {
  checkLinks(await convert(await makeLinkedPdf()));
  const blocks = [heading(1, "One"), { type: "p", runs: [{ text: "go", link: { anchor: "x" } }] } as Block, heading(1, "Two"), para("here", { bookmarks: ["x"] })];
  const made = open(writeEpub(modelOf(blocks), {}, "b", info).bytes);
  expect(made.text("OEBPS/chapter-1.xhtml")).toContain('href="chapter-2.xhtml#a-x"');
  checkLinks(made);
});

test("title and author come from the options, then the PDF", async () => {
  const set = await convert(await makeSamplePdf(), { title: "Cats & <dogs>", author: "A. Writer", cover: false });
  expect(set.opf).toContain("<dc:title>Cats &amp; &lt;dogs&gt;</dc:title>");
  expect(set.opf).toContain("<dc:creator>A. Writer</dc:creator>");
  expect(set.files["OEBPS/cover.xhtml"]).toBeUndefined();
});

test("chapters are cut at the highest headings that repeat", () => {
  const sizes = (blocks: Block[]) => splitChapters(blocks).map((c) => c.length);
  expect(sizes([heading(1, "Book"), heading(2, "A"), para("a"), heading(2, "B"), para("b"), heading(3, "B1"), para("c")])).toEqual([3, 4]);
  expect(sizes([heading(1, "A"), para("a"), heading(2, "A1"), para("b"), heading(1, "B"), para("c")])).toEqual([4, 2]);
  expect(sizes([para("a"), para("b")])).toEqual([2]);
  expect(splitChapters(Array.from({ length: 40 }, () => para("x".repeat(10_000)))).length).toBe(3);
});

test("a book without headings, with odd characters, is still sound", () => {
  const made = open(writeEpub(modelOf([para("a\u0001b \uffff & < ]]>"), { type: "p", runs: [{ text: "dark", color: "1B1B1F" }, { text: "red", color: "C00000" }] }]), {}, "note", info).bytes);
  const body = made.text("OEBPS/chapter-1.xhtml");
  expect(body).toContain("ab  &amp; &lt; ]]&gt;");
  expect(body).not.toContain("#1b1b1f");
  expect(body).toContain("#c00000");
  expect(made.text("OEBPS/nav.xhtml")).toContain('<a href="chapter-1.xhtml">note</a>');
});
