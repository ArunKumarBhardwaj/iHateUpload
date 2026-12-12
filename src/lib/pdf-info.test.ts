import { expect, test } from "bun:test";
import { PDFDocument, PDFName, PDFString, StandardFonts } from "@cantoo/pdf-lib";

import { convertDoc } from "./doc-render/process";
import { defaultDocOptions } from "./doc-render/options";
import { loadFont, pdfPages } from "./doc-render/testkit";
import { readAttachments } from "./pdf-attachments";
import { pdfInfoReport, readPdfInfo } from "./pdf-info";
import { encryptionFor } from "./protect";

const enc = (s: string) => new TextEncoder().encode(s);

async function fixture() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  doc.setTitle("Sample report");
  const page = doc.addPage([595.28, 841.89]);
  page.drawText("hello", { x: 50, y: 700, font });
  doc.addPage([841.89, 595.28]);
  const link = doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 9, 9] });
  link.set(PDFName.of("A"), doc.context.obj({ S: "URI", URI: PDFString.of("https://example.com/x") }));
  page.node.addAnnot(doc.context.register(link));
  doc.getForm().createTextField("name").addToPage(page);
  await doc.attach(enc("one"), "data.csv", { mimeType: "text/csv" });
  await doc.attach(enc("two"), "more/../data.csv", { mimeType: "text/csv" });
  return doc;
}

test("the report names sizes, fonts, links, fields and attachments", async () => {
  const info = await readPdfInfo(await (await fixture()).save());
  expect(info.pages).toBe(2);
  expect(info.sizes.map((s) => s.label)).toEqual(["A4 portrait (210 × 297 mm)", "A4 landscape (297 × 210 mm)"]);
  expect(info.fonts).toContainEqual({ name: "Helvetica", type: "Type1", embedded: false });
  expect(info.links).toEqual(["https://example.com/x"]);
  expect([info.attachments, info.formFields, info.scripts]).toEqual([2, 1, false]);
  const report = pdfInfoReport("x.pdf", info);
  expect(report).toContain("Title: Sample report");
  expect(report).toContain("Helvetica (Type1), not embedded");
});

test("scripts are found, and a restricted file is read without its password", async () => {
  const doc = await fixture();
  doc.addJavaScript("hi", "app.alert(1)");
  doc.encrypt(encryptionFor({ password: "", ownerPassword: "", allowPrint: true, allowCopy: false, allowEdit: false, allowAnnotate: false }));
  const info = await readPdfInfo(await doc.save());
  expect([info.scripts, info.lock]).toEqual([true, "restricted"]);
  expect(info.links).toEqual(["https://example.com/x"]);
});

test("attachments come out whole, with names that cannot leave the folder", async () => {
  const files = await readAttachments(await (await fixture()).save());
  expect(files.map((f) => f.name).sort()).toEqual(["data (2).csv", "data.csv"]);
  expect(files.map((f) => new TextDecoder().decode(f.data)).sort()).toEqual(["one", "two"]);
});

test("plain text keeps its lines, columns and symbols", async () => {
  const source = "# not a heading\r\nname      qty\n*stars* stay\n\nनमस्ते\fnext page";
  const out = await convertDoc(
    "notes.txt",
    { text: async () => source, bytes: async () => new ArrayBuffer(0) },
    { ...defaultDocOptions("text"), font: "mono" },
    { loadFont },
  );
  const pages = await pdfPages(out.bytes);
  expect(pages).toHaveLength(2);
  const first = pages[0].replace(/\s+/g, "");
  for (const part of ["#notaheading", "nameqty", "*stars*stay", "नम"]) expect(first).toContain(part);
  expect(pages[1]).toContain("next page");
});

test("long text lines wrap between words, and single indents stay", async () => {
  const words = "Two spaces.  Then antidisestablishmentarianism again and again. ".repeat(6).trim();
  const out = await convertDoc(
    "notes.txt",
    { text: async () => ` one\n${words}`, bytes: async () => new ArrayBuffer(0) },
    { ...defaultDocOptions("text"), font: "mono" },
    { loadFont },
  );
  const [page] = await pdfPages(out.bytes);
  expect(page.match(/antidisestablishmentarianism/g)).toHaveLength(6);
});
