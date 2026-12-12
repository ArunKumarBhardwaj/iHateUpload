import { expect, test } from "bun:test";
import { PDFDocument, PDFName, PDFRawStream, PDFString, StandardFonts, decodePDFRawStream } from "@cantoo/pdf-lib";

import { pdfPages } from "../doc-render/testkit";
import { copyPagesOnly } from "./copy-pages";
import { buildOrganized } from "./organize";

/** Page 1 links to page 2 and shares a form with it; page 2 holds the secrets. */
async function fixture() {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const pages = ["KEEPONE", "SECRETPAGE", "KEEPTHREE"].map((text) => {
    const page = doc.addPage([300, 300]);
    page.drawText(text, { x: 20, y: 200, font });
    return page;
  });
  for (const target of [
    { Dest: [pages[1].ref, PDFName.of("Fit")] },
    { A: { S: "GoTo", D: [pages[1].ref, PDFName.of("Fit")] } },
  ]) {
    pages[0].node.addAnnot(
      doc.context.register(doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 9, 9], ...target })),
    );
  }
  const note = doc.context.obj({ Type: "Annot", Subtype: "Text", Rect: [0, 0, 9, 9], Contents: PDFString.of("SECRETNOTE") });
  pages[1].node.addAnnot(doc.context.register(note));
  const form = doc.getForm();
  const field = (name: string, value: string, on: number[]) => {
    const f = form.createTextField(name);
    f.setText(value);
    for (const i of on) f.addToPage(pages[i], { x: 20, y: 40 * i + 20, width: 100, height: 20 });
  };
  field("group.kept", "KEPTVALUE", [0]);
  field("group.gone", "SECRETVALUE", [1]);
  field("group.twice", "SHAREDVALUE", [0, 1]);
  field("group.goneTwice", "SECRETTWICE", [1, 1]);
  return PDFDocument.load(await doc.save());
}

/** Everything in the file, unpacked, whether or not a reader would show it. */
async function contents(doc: PDFDocument) {
  const loaded = await PDFDocument.load(await doc.save());
  let all = "";
  for (const [, object] of loaded.context.enumerateIndirectObjects()) {
    all += object.toString();
    if (object instanceof PDFRawStream) all += new TextDecoder("latin1").decode(decodePDFRawStream(object).decode());
  }
  return { loaded, has: (word: string) => all.includes(word) || all.toUpperCase().includes(Buffer.from(word).toString("hex").toUpperCase()) };
}

const SECRETS = ["SECRETPAGE", "SECRETNOTE", "SECRETVALUE", "SECRETTWICE"];

test("left-out pages are not in the new file, even when a kept page points at them", async () => {
  const donor = await fixture();
  expect(SECRETS.map((await contents(donor)).has)).toEqual([true, true, true, true]);
  const out = await PDFDocument.create();
  for (const page of await copyPagesOnly(out, donor, [0, 2])) out.addPage(page);
  const { loaded, has } = await contents(out);
  expect(loaded.getPageCount()).toBe(2);
  expect(SECRETS.filter(has)).toEqual([]);
  expect(["KEEPONE", "KEEPTHREE", "KEPTVALUE", "SHAREDVALUE"].filter(has)).toHaveLength(4);
  const text = await pdfPages(await out.save());
  expect(text[0]).toContain("KEEPONE");
});

test("the source is whole again afterwards", async () => {
  const donor = await fixture();
  const first = await PDFDocument.create();
  await copyPagesOnly(first, donor, [0]);
  const second = await PDFDocument.create();
  for (const page of await copyPagesOnly(second, donor, [1])) second.addPage(page);
  expect(SECRETS.filter((await contents(second)).has)).toEqual(SECRETS);
});

test("pages dropped in Organize are gone as well", async () => {
  const entry = (src: number) => ({ id: `p${src}`, src, turn: 0 as const });
  const out = await buildOrganized(await fixture(), [entry(2), entry(0)]);
  expect(SECRETS.filter((await contents(out)).has)).toEqual([]);
});
