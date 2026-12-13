import { describe, expect, test } from "bun:test";
import { strToU8, zipSync } from "fflate";

import { makePng, makeSamplePdf } from "@/lib/pdf-to-word/fixture";
import { decodeEntities } from "../word-to-pdf/html";
import { readEpub } from "./epub";
import { htmlToDoc } from "./html-doc";
import { defaultDocOptions, type DocConvertOptions } from "./options";
import { convertDoc } from "./process";
import { loadFont } from "./testkit";

const PNG = makePng(40, 60, [10, 120, 200]);
const page = (body: string, head = "") =>
  `<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE html><html xmlns="http://www.w3.org/1999/xhtml"><head><title/>${head}<script src="x.js"/></head><body>${body}</body></html>`;

/** A two-chapter book: style sheet, picture, cover in SVG, a note link, nested contents. */
function makeBook(change: Record<string, string | Uint8Array | null> = {}): Uint8Array {
  const files: Record<string, string | Uint8Array | null> = {
    mimetype: "application/epub+zip",
    "META-INF/container.xml": `<?xml version="1.0"?><container><rootfiles><rootfile full-path="OPS/book.opf"/></rootfiles></container>`,
    "OPS/book.opf":
      `<?xml version="1.0"?><opf:package xmlns:opf="http://www.idpf.org/2007/opf"><opf:metadata xmlns:dc="x"><dc:title>The Tide &amp; the Town</dc:title><dc:creator>Mira Sen</dc:creator></opf:metadata>` +
      `<opf:manifest><opf:item id="c" href="text/cover.xhtml" media-type="application/xhtml+xml"/><opf:item id="two" href="text/chapter%202.xhtml" media-type="application/xhtml+xml"/><opf:item id="one" href="text/one.xhtml" media-type="application/xhtml+xml"/>` +
      `<opf:item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><opf:item id="css" href="css/s.css" media-type="text/css"/><opf:item id="img" href="img/p.png" media-type="image/png" properties="cover-image"/></opf:manifest>` +
      `<opf:spine><opf:itemref idref="c"/><opf:itemref idref="one"/><opf:itemref idref="two"/></opf:spine></opf:package>`,
    "OPS/nav.xhtml": page(`<nav epub:type="toc"><ol><li><a href="text/one.xhtml">First light</a><ol><li><a href="text/one.xhtml#s2">The boat</a></li></ol></li><li><a href="text/chapter%202.xhtml#gone">Second</a></li></ol></nav>`),
    "OPS/css/s.css": `p.body{text-indent:2em;margin:0} .lead{color:#c00000}`,
    "OPS/text/cover.xhtml": page(`<svg viewBox="0 0 1 1"><image width="100%" xlink:href="../img/p.png"/></svg>`),
    "OPS/text/one.xhtml": page(
      `<h1>First light</h1><p class="lead">Dawn&mdash;caf&eacute; &ldquo;open&rdquo;.</p><p class="body">Read the note<a href="chapter%202.xhtml#n1">1</a> now.</p><h2 id="s2">The boat</h2><a id="stray"/><p>It left.</p>`,
      `<link rel="stylesheet" href="../css/s.css"/>`,
    ),
    "OPS/text/chapter 2.xhtml": page(`<h1>Second</h1><p>Body.</p><p><a id="n1"></a>The note itself.</p><img src="../img/p.png" width="100%" height="100%"/>`),
    "OPS/img/p.png": PNG,
    ...change,
  };
  return zipSync(Object.fromEntries(Object.entries(files).flatMap(([k, v]) => (v === null ? [] : [[k, typeof v === "string" ? strToU8(v) : v]]))));
}

async function convert(book: Uint8Array, options: Partial<DocConvertOptions> = {}) {
  const data = { text: async () => "", bytes: async () => book.slice().buffer as ArrayBuffer };
  const out = await convertDoc("book.epub", data, { ...defaultDocOptions("epub"), ...options }, { loadFont, rasterise: async () => null });
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const pdf = await getDocument({ data: out.bytes.slice(), verbosity: 0 }).promise;
  const pages = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    const p = await pdf.getPage(i);
    const items = (await p.getTextContent()).items.flatMap((it) => ("str" in it && it.str.trim() ? [{ text: it.str, x: it.transform[4], size: it.transform[0] }] : []));
    pages.push({ items, text: items.map((i) => i.text).join(" ").replace(/\s+/g, " "), notes: await p.getAnnotations() });
  }
  return { out, pdf, pages };
}

describe("epub to pdf", () => {
  test("follows the reading order, one chapter per page, with the book's title and author", async () => {
    const { pdf, pages } = await convert(makeBook());
    expect(pages).toHaveLength(3);
    expect(pages[1].text).toContain("First light");
    expect(pages[1].text).toContain("Dawn—café “open”.");
    expect(pages[2].text).toContain("The note itself.");
    expect(pages[2].text).toContain("Page 3 of 3");
    const { info } = await pdf.getMetadata();
    expect(info).toMatchObject({ Title: "The Tide & the Town", Author: "Mira Sen" });
  });

  test("the contents become nested bookmarks that open the right page", async () => {
    const { pdf } = await convert(makeBook());
    const outline = await pdf.getOutline();
    expect(outline.map((o) => o.title)).toEqual(["First light", "Second"]);
    expect(outline[0].items.map((o) => o.title)).toEqual(["The boat"]);
    const at = async (dest: unknown) => (await pdf.getPageIndex((dest as [{ num: number; gen: number }])[0])) + 1;
    expect(await at(outline[0].items[0].dest)).toBe(2);
    // Its exact place is missing from the book, so it opens the chapter.
    expect(await at(outline[1].dest)).toBe(3);
  });

  test("a link to a note opens the note's page", async () => {
    const { pdf, pages } = await convert(makeBook());
    const link = pages[1].notes.find((n) => n.subtype === "Link");
    expect(await pdf.getPageIndex(link.dest[0])).toBe(2);
  });

  test("style sheets count: indents, and the size and typeface chosen", async () => {
    const { pages } = await convert(makeBook(), { fontSize: 13, margin: "narrow" });
    const item = (words: string) => pages[1].items.find((i) => i.text.includes(words))!;
    expect(item("Dawn").x).toBeCloseTo(36, 0);
    expect(item("Read the note").x).toBeCloseTo(36 + 26, 0);
    expect(item("Dawn").size).toBeCloseTo(13, 1);
  });

  test("older books: contents from the NCX, cover named in the metadata and not shown twice", async () => {
    const opf = `<package><metadata><title>Old</title><meta name="cover" content="img"/></metadata><manifest><item id="one" href="text/one.xhtml" media-type="application/xhtml+xml"/><item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/><item id="img" href="img/p.png" media-type="image/png"/></manifest><spine toc="ncx"><itemref idref="one"/></spine></package>`;
    const ncx = `<ncx><navMap><navPoint><navLabel><text>Start</text></navLabel><content src="text/one.xhtml"/><navPoint><navLabel><text>Boat</text></navLabel><content src="text/one.xhtml#s2"/></navPoint></navPoint></navMap></ncx>`;
    const { pdf, pages } = await convert(makeBook({ "OPS/book.opf": opf, "OPS/toc.ncx": ncx }));
    expect(pages).toHaveLength(2);
    expect(pages[0].text).not.toContain("First light");
    const outline = await pdf.getOutline();
    expect([outline[0].title, outline[0].items[0].title]).toEqual(["Start", "Boat"]);
  });

  test("says so when a book is protected, broken or not a book", async () => {
    const lock = (algorithm: string) => makeBook({ "META-INF/encryption.xml": `<encryption><enc:EncryptedData><enc:EncryptionMethod Algorithm="${algorithm}"/></enc:EncryptedData></encryption>` });
    await expect(readEpub(lock("http://www.w3.org/2001/04/xmlenc#aes128-cbc"))).rejects.toThrow("copy-protected");
    expect((await readEpub(lock("http://www.idpf.org/2008/embedding"))).pages).toHaveLength(3);
    await expect(readEpub(strToU8("hello"))).rejects.toThrow("not an EPUB");
    await expect(readEpub(zipSync({ "a.txt": strToU8("x") }))).rejects.toThrow("not an EPUB");
  });

  test("a book made by PDF to EPUB converts back", async () => {
    const { getDocument, OPS } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const { convertPdfToEpub } = await import("@/lib/pdf-to-epub/convert");
    const pdf = await getDocument({ data: await makeSamplePdf(), fontExtraProperties: true, standardFontDataUrl: `${process.cwd()}/node_modules/pdfjs-dist/standard_fonts/` }).promise;
    const book = await convertPdfToEpub(pdf as never, "sample", { cover: false }, { OPS: OPS as never, rasterizeImage: async () => ({ data: PNG, mime: "image/png" }) }, () => {});
    const back = await convert(book.bytes);
    const text = back.pages.map((p) => p.text).join(" ");
    for (const words of ["Quarterly Report", "The quick brown fox", "First bullet item", "Pears", "Closing line", "Appendix"]) expect(text).toContain(words);
  });
});

test("html: named letters, and links between ids", async () => {
  expect(decodeEntities("&Eacute;&eacute;&hellip;&AMP;&nope;&frac12;&sup2;&euro;")).toBe("Éé…&&nope;½²€");
  const ids = new Map([["a", 1], ["b", 2]]);
  const doc = await htmlToDoc(`<p id="a"><span id="b">x</span></p>`, { ids });
  expect(doc.blocks[0]).toMatchObject({ kind: "para", anchor: 1 });
  expect(doc.same?.get(2)).toBe(1);
});
