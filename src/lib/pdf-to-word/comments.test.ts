import { expect, test } from "bun:test";
import JSZip from "jszip";
import { getDocument, OPS } from "pdfjs-dist/legacy/build/pdf.mjs";

import { makeReviewedPdf } from "./fixture";
import { buildDocument, convertPdf, type ConvertDeps } from "./index";

const deps: ConvertDeps = { OPS: OPS as unknown as Record<string, number>, rasterizeImage: async () => null };
const open = async () =>
  (await getDocument({ data: await makeReviewedPdf(), fontExtraProperties: true, standardFontDataUrl: `${process.cwd()}/node_modules/pdfjs-dist/standard_fonts/` }).promise) as never;

async function convert(mode: "editable" | "exact") {
  const result = await convertPdf(await open(), "Reviewed", { mode, language: "eng" }, deps, () => {});
  const zip = await JSZip.loadAsync(result.bytes);
  const read = (name: string) => zip.file(name)!.async("string");
  return { result, doc: await read("word/document.xml"), comments: await read("word/comments.xml"), threads: await read("word/commentsExtended.xml"), types: await read("[Content_Types].xml"), rels: await read("word/_rels/document.xml.rels") };
}

const textOf = (xml: string) => [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((m) => m[1]).join("");
/** The text a comment's range covers. */
const covered = (doc: string, id: string) => textOf(doc.slice(doc.indexOf(`<w:commentRangeStart w:id="${id}"/>`), doc.indexOf(`<w:commentRangeEnd w:id="${id}"/>`)));
const idOf = (comments: string, text: string) => comments.split("<w:comment ").find((c) => c.includes(text))!.match(/w:id="(\d+)"/)![1];

test("comments land on the words they were made on", async () => {
  const { result, doc, comments, types, rels } = await convert("editable");
  expect(covered(doc, idOf(comments, "Is this fixed"))).toBe("first of May");
  expect(covered(doc, idOf(comments, "Say bill"))).toBe("invoice");
  expect(covered(doc, idOf(comments, "Boxed"))).toBe("Payment");
  expect(covered(doc, idOf(comments, "Margin note"))).toBe("The last paragraph has nothing to say.");
  expect(comments).toContain("Is this fixed? &lt;ask&gt; Sam &amp; Co");
  expect(comments).toContain('w:author="Asha Rao" w:date="2026-12-01T09:30:00Z" w:initials="AR"');
  expect(comments).toContain("ठीक है");
  expect(types).toContain("/word/comments.xml");
  expect(rels).toContain('Target="comments.xml"');
  expect(result.notes).toContain("5 comments are now Word comments.");
});

test("every comment has exactly one start, end and reference", async () => {
  for (const mode of ["editable", "exact"] as const) {
    const { doc, comments } = await convert(mode);
    const ids = [...comments.matchAll(/<w:comment w:id="(\d+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(5);
    for (const id of ids) {
      for (const tag of ["commentRangeStart", "commentRangeEnd", "commentReference"]) expect(doc.split(`<w:${tag} w:id="${id}"/>`)).toHaveLength(2);
    }
  }
});

test("marks keep their look and a reply joins its thread", async () => {
  const { doc, comments, threads } = await convert("editable");
  const run = (text: string) => doc.split("<w:r>").find((r) => r.includes(`>${text}<`))!;
  expect(run("first of May")).toContain('w:fill="FFCC33"');
  expect(run("thirty days")).toContain('<w:u w:val="single"/>');
  expect(run("invoice")).toContain("<w:strike/>");
  expect(run("Payment")).not.toContain("w:strike");
  const para = (text: string) => [...comments.split("<w:comment ").find((c) => c.includes(text))!.matchAll(/w14:paraId="(\w+)"/g)].pop()![1];
  expect(threads).toContain(`w15:paraId="${para("Signed off")}" w15:paraIdParent="${para("Is this fixed")}"`);
});

test("the exact layout quotes the words, since a text box cannot hold a comment", async () => {
  const { doc, comments } = await convert("exact");
  expect(comments).toContain("“first of May”");
  for (const box of doc.match(/<w:txbxContent>.*?<\/w:txbxContent>/g) ?? []) expect(box).not.toContain("comment");
});

test("other converters get no comments", async () => {
  const built = await buildDocument(await open(), { mode: "editable", embedFonts: false }, deps, () => {});
  expect(built.model.comments).toEqual([]);
  expect(JSON.stringify(built.model.sections)).not.toContain("comments");
});
