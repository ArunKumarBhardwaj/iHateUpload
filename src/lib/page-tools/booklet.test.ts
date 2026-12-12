import { describe, expect, test } from "bun:test";
import { PDFArray, PDFDocument, PDFName, StandardFonts, degrees } from "@cantoo/pdf-lib";

import { pdfPages } from "../doc-render/testkit";
import { DEFAULT_BOOKLET, bookletSides, buildBooklet } from "./booklet";
import { DEFAULT_MARGINS, addMargins, storedSides } from "./margins";
import { PT_PER_MM } from "./geometry";

async function fixture(pages: number) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    doc.addPage([400, 600]).drawText(`P${i + 1}`, { x: 40, y: 500, size: 24, font });
  }
  return PDFDocument.load(await doc.save());
}

describe("booklet", () => {
  test("eight pages land where folding puts them in order", () => {
    const human = bookletSides(8, "left").map((side) => side.map((i) => (i === null ? 0 : i + 1)));
    expect(human).toEqual([[8, 1], [2, 7], [6, 3], [4, 5]]);
  });

  test("short counts are padded with blanks at the back", () => {
    expect(bookletSides(5, "left")).toEqual([[null, 0], [1, null], [null, 2], [3, 4]]);
    expect(bookletSides(1, "left")).toEqual([[null, 0], [null, null]]);
  });

  test("right-bound swaps the halves", () => {
    expect(bookletSides(4, "right")).toEqual([[0, 3], [2, 1]]);
  });

  test("sheets are two pages wide and text stays text", async () => {
    const out = await buildBooklet(await fixture(6), DEFAULT_BOOKLET);
    expect(out.getPageCount()).toBe(4);
    expect(out.getPage(0).getSize()).toEqual({ width: 800, height: 600 });
    const text = await pdfPages(await out.save());
    expect(text.map((t) => t.match(/P\d/g) ?? [])).toEqual([["P1"], ["P2"], ["P6", "P3"], ["P4", "P5"]]);
  });

  test("filled fields are printed, also on a turned page", async () => {
    const doc = await fixture(1);
    const field = doc.getForm().createTextField("name");
    field.setText("FILLED");
    field.addToPage(doc.getPage(0), { x: 40, y: 100, width: 200, height: 30 });
    doc.getPage(0).setRotation(degrees(90));
    const out = await buildBooklet(await PDFDocument.load(await doc.save()), DEFAULT_BOOKLET);
    expect((await pdfPages(await out.save())).join(" ")).toContain("FILLED");
  });
});

describe("margins", () => {
  test("shown sides map to stored sides on turned pages", () => {
    const s = { top: 1, right: 2, bottom: 3, left: 4 };
    expect(storedSides(s, 90)).toEqual({ left: 1, top: 2, right: 3, bottom: 4 });
    expect(storedSides(s, 180)).toEqual({ top: 3, right: 4, bottom: 1, left: 2 });
    expect(storedSides(s, 270)).toEqual({ right: 1, bottom: 2, left: 3, top: 4 });
  });

  test("enlarging grows the page and keeps text", async () => {
    const doc = await fixture(2);
    addMargins(doc, { ...DEFAULT_MARGINS, left: 30, mirror: true }, [0, 1]);
    const [a, b] = doc.getPages().map((p) => p.getMediaBox());
    expect(a.width).toBeCloseTo(400 + 45 * PT_PER_MM, 3);
    expect(a.x).toBeCloseTo(-30 * PT_PER_MM, 3);
    // Page two has its wide side on the right.
    expect(b.x).toBeCloseTo(-15 * PT_PER_MM, 3);
    expect((await pdfPages(await doc.save())).join()).toContain("P2");
  });

  test("what a crop had hidden stays hidden when the page grows", async () => {
    const doc = await fixture(1);
    doc.getPage(0).setCropBox(100, 100, 200, 200);
    addMargins(doc, DEFAULT_MARGINS, [0]);
    const bytes = await doc.save({ useObjectStreams: false });
    expect(new TextDecoder("latin1").decode(bytes)).toContain("100 100 200 200 re W n");
  });

  test("shrinking keeps the sheet and moves links with the text", async () => {
    const doc = await fixture(1);
    const page = doc.getPage(0);
    const link = doc.context.obj({ Type: "Annot", Subtype: "Link", Rect: [0, 0, 400, 600] });
    page.node.addAnnot(doc.context.register(link));
    page.setRotation(degrees(90));
    addMargins(doc, { ...DEFAULT_MARGINS, mode: "shrink", top: 20, right: 0, bottom: 0, left: 0 }, [0]);
    expect(page.getSize()).toEqual({ width: 400, height: 600 });
    const rect = (page.node.Annots()!.lookup(0) as typeof link).lookup(PDFName.of("Rect"), PDFArray);
    const [x1, , x2] = rect.asArray().map((n) => Number(n.toString()));
    // Shown top is the stored left edge on a page turned 90 degrees.
    expect(x1).toBeCloseTo(20 * PT_PER_MM, 1);
    expect(x2).toBeCloseTo(400, 1);
  });

  test("impossible margins say so", async () => {
    const doc = await fixture(1);
    expect(() => addMargins(doc, { ...DEFAULT_MARGINS, mode: "shrink", left: 200 }, [0])).toThrow(/no room/);
  });
});
