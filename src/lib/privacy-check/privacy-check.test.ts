import { describe, expect, test } from "bun:test";
import { createCanvas } from "@napi-rs/canvas";
import fontkit from "@pdf-lib/fontkit";
import { PDFArray, PDFDocument, PDFName, PDFRawStream, PDFString, degrees, rgb, type PDFPage } from "@cantoo/pdf-lib";

import { loadFont, pdfPages } from "@/lib/doc-render/testkit";
import { checkPrivacy, earlierVersions, type PrivacyCheck } from "./check";
import { cleanCopy } from "./clean";
import type { MakeSurface } from "./draw";
import { cleanNote, privacyReport } from "./process";

const N = PDFName.of;
const surface: MakeSurface = (width, height) => {
  const canvas = createCanvas(width, height);
  return {
    ctx: canvas.getContext("2d") as unknown as CanvasRenderingContext2D,
    canvas: canvas as unknown as HTMLCanvasElement,
    jpeg: async () => new Uint8Array(canvas.toBuffer("image/jpeg", 88)),
    free: () => {},
  };
};
const check = (bytes: Uint8Array) => checkPrivacy(bytes, bytes, surface);
const titles = (c: PrivacyCheck, level?: string) => c.findings.filter((f) => !level || f.level === level).map((f) => f.title);
const linesOf = (c: PrivacyCheck, title: string) => c.findings.find((f) => f.title.startsWith(title))?.lines ?? [];
/** Everything readable in the file, streams unpacked. */
async function everything(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const out: string[] = [];
  for (const [, object] of doc.context.enumerateIndirectObjects()) {
    out.push(object.toString());
    if (object instanceof PDFRawStream) out.push(new TextDecoder("latin1").decode(object.getContents()));
  }
  return out.join("\n");
}

async function blank(size: [number, number] = [400, 300]) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await loadFont("Carlito-Regular.ttf"));
  const page = doc.addPage(size);
  const write = (text: string, x: number, y: number, extra: object = {}) => page.drawText(text, { x, y, size: 14, font, ...extra });
  return { doc, font, page, write };
}
const annot = (doc: PDFDocument, page: PDFPage, entries: Record<string, unknown>) => {
  const dict = doc.context.obj({ Type: "Annot", ...entries } as never);
  page.node.addAnnot(doc.context.register(dict));
};

describe("hidden text", () => {
  test("an ordinary page raises nothing", async () => {
    const { doc, page, write } = await blank();
    write("Illicit filling, will it tell? 1,111.11 - i.i.l.l.", 20, 250);
    write("Pale but readable", 20, 220, { color: rgb(0.8, 0.8, 0.8) });
    page.drawRectangle({ x: 10, y: 90, width: 300, height: 40, color: rgb(0.1, 0.1, 0.1) });
    write("White on a dark band", 20, 105, { color: rgb(1, 1, 1) });
    write("Tiny footnote print here", 20, 40, { size: 5 });
    const c = await check(await doc.save());
    expect(c.findings).toEqual([]);
    expect(privacyReport("a.pdf", c)).toContain("Nothing hidden was found.");
  });

  test("text under a box, a white patch, white text and text off the page are found", async () => {
    const { doc, page, write, font } = await blank();
    write("Name: Asha Verma, paid in full", 20, 250);
    const from = 20 + font.widthOfTextAtSize("Name: ", 14);
    page.drawRectangle({ x: from - 1, y: 246, width: font.widthOfTextAtSize("Asha Verma", 14) + 2, height: 15, color: rgb(0, 0, 0) });
    write("Salary 900000", 20, 200);
    page.drawRectangle({ x: 10, y: 190, width: 200, height: 30, color: rgb(1, 1, 1) });
    write("secret keywords", 20, 150, { color: rgb(1, 1, 1) });
    write("printer slug", 450, 100);
    const lines = linesOf(await check(await doc.save()), "Text that is hidden");
    expect(lines).toEqual([
      "Page 1, under a dark area: “Asha Verma”",
      "Page 1, where the page looks blank: “Salary 900000 secret keywords”",
      "Page 1, outside the edge of the page: “printer slug”",
    ]);
  });

  test("turned pages and turned text are read in the right place", async () => {
    const { doc, page, write } = await blank();
    page.setRotation(degrees(90));
    write("Visible line of text", 20, 250);
    write("Upright words", 300, 40, { rotate: degrees(90) });
    write("Covered words", 340, 40, { rotate: degrees(90) });
    page.drawRectangle({ x: 325, y: 30, width: 25, height: 130, color: rgb(0, 0, 0) });
    const lines = linesOf(await check(await doc.save()), "Text that is hidden");
    expect(lines).toEqual(["Page 1, under a dark area: “Covered words”"]);
  });

  test("a black box added as a comment does not fool it", async () => {
    const { doc, page, write } = await blank();
    write("Account 12345678", 20, 250);
    annot(doc, page, { Subtype: "Square", Rect: [10, 240, 200, 270], C: [0, 0, 0], IC: [0, 0, 0], F: 4 });
    expect(linesOf(await check(await doc.save()), "Text that is hidden")).toEqual(["Page 1, under a dark area: “Account 12345678”"]);
  });
});

test("older saves are searched for text that is gone now", async () => {
  const { doc, write } = await blank();
  write("Quoted price 4200", 20, 250);
  const first = await doc.save({ useObjectStreams: false });
  const edited = await PDFDocument.load(first, { updateMetadata: false });
  const page = edited.getPage(0);
  const ref = page.node.get(N("Contents"));
  const target = ref instanceof PDFArray ? ref.get(0) : ref;
  // A second save is added to the end of the first, as most editors do.
  const at = first.length;
  const id = target!.toString().split(" ")[0];
  const size = edited.context.largestObjectNumber + 1;
  const root = edited.context.trailerInfo.Root!.toString();
  const prev = /startxref\s+(\d+)/.exec(new TextDecoder("latin1").decode(first))![1];
  const body = `\n${id} 0 obj\n<</Length 0>>\nstream\n\nendstream\nendobj\n`;
  const tail = `${body}xref\n${id} 1\n${String(at + 1).padStart(10, "0")} 00000 n \ntrailer\n<</Size ${size}/Root ${root}/Prev ${prev}>>\nstartxref\n${at + body.length}\n%%EOF\n`;
  const bytes = new Uint8Array([...first, ...new TextEncoder().encode(tail)]);
  expect(earlierVersions(bytes)).toHaveLength(1);
  expect((await pdfPages(bytes)).join("")).not.toContain("Quoted");

  const c = await check(bytes);
  expect(linesOf(c, "Earlier versions still hold")).toEqual(["“Quoted price 4200”"]);
  const clean = await cleanCopy(bytes, c.redraw, surface);
  expect(earlierVersions(clean)).toEqual([]);
  expect(titles(await check(clean))).toEqual([]);
});

test("the cleaned copy holds none of it, and a second check agrees", async () => {
  const { doc, page, write } = await blank();
  doc.setAuthor("Meera Iyer");
  doc.setTitle("Draft 7");
  write("Agreement between two parties", 20, 250);
  write("PAN ABCPE1234F", 20, 200);
  page.drawRectangle({ x: 10, y: 190, width: 200, height: 30, color: rgb(0, 0, 0) });

  const form = doc.getForm();
  const field = form.createTextField("gone");
  field.setText("typed on page one");
  field.addToPage(page, { x: 20, y: 20, width: 150, height: 20 });

  const second = doc.addPage([400, 300]);
  second.drawText("Page two stays text", { x: 20, y: 250, size: 14, font: await doc.embedFont(await loadFont("Carlito-Regular.ttf")) });
  const kept = form.createTextField("kept");
  kept.setText("still here");
  kept.addToPage(second, { x: 20, y: 20, width: 150, height: 20 });
  annot(doc, second, { Subtype: "Text", Rect: [300, 250, 320, 270], T: PDFString.of("Ravi"), Contents: PDFString.of("is this legal?") });
  annot(doc, second, { Subtype: "Highlight", Rect: [20, 245, 150, 265], QuadPoints: [20, 265, 150, 265, 20, 245, 150, 245], C: [1, 1, 0], T: PDFString.of("Ravi"), Contents: PDFString.of("check this") });
  annot(doc, second, { Subtype: "Link", Rect: [0, 0, 9, 9], A: { S: "URI", URI: PDFString.of("https://example.com/") } });
  second.node.set(N("Thumb"), doc.context.register(doc.context.stream("thumbnail-bytes", { Width: 1 })));

  const third = doc.addPage([400, 300]);
  third.drawText("Marked words", { x: 20, y: 250, size: 14, font: await doc.embedFont(await loadFont("Carlito-Regular.ttf")) });
  annot(doc, third, { Subtype: "Redact", Rect: [15, 240, 150, 270], QuadPoints: [15, 270, 150, 270, 15, 240, 150, 240] });
  await doc.attach(new TextEncoder().encode("attached-bytes"), "cost-sheet.csv", { mimeType: "text/csv" });
  doc.addJavaScript("hi", "app.alert('opened')");
  const bytes = await doc.save();

  const before = await check(bytes);
  expect(titles(before, "leak")).toEqual(["Text that is hidden but can still be copied", "Redaction marks that were never applied"]);
  expect(titles(before, "trace")).toEqual(["File details", "Comments and who wrote them", "Attached files", "Scripts"]);
  expect(linesOf(before, "Redaction marks")[0]).toContain("page 3");
  expect(linesOf(before, "Personal details")).toEqual(["PAN: 1 on page 1"]);
  expect(linesOf(before, "Attached")).toEqual(["cost-sheet.csv"]);
  expect([...before.redraw.keys()]).toEqual([0, 2]);

  const clean = await cleanCopy(bytes, before.redraw, surface);
  const after = await check(clean);
  expect(after.findings).toEqual([]);
  const inside = await everything(clean);
  for (const secret of ["Meera", "Draft 7", "ABCPE", "typed on page one", "Ravi", "legal", "check this", "thumbnail", "attached-bytes", "cost-sheet", "alert"]) {
    expect(inside).not.toContain(secret);
  }
  expect(inside).toContain("example.com");
  const pages = await pdfPages(clean);
  expect(pages[0] + pages[2]).toBe("");
  expect(pages[1]).toContain("Page two stays text");
  const left = (await PDFDocument.load(clean)).getForm().getFields().map((f) => f.getName());
  expect(left).toEqual(["kept"]);
  expect(cleanNote(before, after)).toBe("Checked again: nothing hidden is left. Pages 1, 3 are now pictures, so their text cannot be selected.");
});

test("a layer that is switched off is found and left behind", async () => {
  const { doc, page, write } = await blank();
  write("Public text", 20, 250);
  const layer = doc.context.register(doc.context.obj({ Type: "OCG", Name: PDFString.of("Internal notes") }));
  doc.catalog.set(N("OCProperties"), doc.context.obj({ OCGs: [layer], D: { OFF: [layer], Order: [layer] } }));
  page.node.Resources()!.set(N("Properties"), doc.context.obj({ L0: layer }));
  const stream = doc.context.register(doc.context.stream("/OC /L0 BDC 1 0 0 rg 50 50 100 60 re f EMC"));
  page.node.addContentStream(stream);
  const bytes = await doc.save();
  const c = await check(bytes);
  expect(linesOf(c, "Layers")).toEqual(["Internal notes", "Anyone can switch them back on. They are on page 1."]);
  const clean = await cleanCopy(bytes, c.redraw, surface);
  expect(titles(await check(clean))).toEqual([]);
});
