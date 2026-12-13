import { expect, test } from "bun:test";
import { degrees, PDFDocument, StandardFonts } from "@cantoo/pdf-lib";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

import { loadFont } from "../doc-render/testkit";
import { markupReady, nearWord, selectWords, splitWords, type Markup, type MarkupOptions } from "./model";
import { saveMarkup } from "./save";

const mark = (extra: Partial<Markup> & Pick<Markup, "kind">): Markup => ({
  id: crypto.randomUUID(), pageIndex: 0, color: "#ffd60a", size: 2, points: [], boxes: [], text: "", ...extra,
});
const options = (marks: Markup[], extra: Partial<MarkupOptions> = {}): MarkupOptions => ({ kind: "markup", marks, author: "Asha", output: "comments", ...extra });

async function sample(rotate = 0) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([400, 600]);
  page.drawText("Rent is due on the first day", { x: 50, y: 500, size: 14, font: await doc.embedFont(StandardFonts.Helvetica) });
  if (rotate) page.setRotation(degrees(rotate));
  return (await doc.save()).buffer as ArrayBuffer;
}

async function annotations(bytes: Uint8Array) {
  const doc = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  const page = await doc.getPage(1);
  return { page, list: await page.getAnnotations() };
}

const all: Markup[] = [
  mark({ kind: "highlight", boxes: [{ x: 50, y: 88, w: 80, h: 14 }], text: "Ask about this" }),
  mark({ kind: "underline", boxes: [{ x: 50, y: 88, w: 80, h: 14 }] }),
  mark({ kind: "strike", boxes: [{ x: 50, y: 88, w: 80, h: 14 }] }),
  mark({ kind: "pen", points: [{ x: 10, y: 10 }, { x: 30, y: 40 }, { x: 60, y: 20 }] }),
  mark({ kind: "arrow", points: [{ x: 200, y: 200 }, { x: 300, y: 250 }] }),
  mark({ kind: "line", points: [{ x: 200, y: 220 }, { x: 300, y: 270 }] }),
  mark({ kind: "rect", points: [{ x: 120, y: 300 }, { x: 60, y: 350 }] }),
  mark({ kind: "ellipse", points: [{ x: 60, y: 400 }, { x: 120, y: 450 }] }),
  mark({ kind: "note", points: [{ x: 300, y: 50 }], text: "किराया कब देना है?" }),
  mark({ kind: "text", points: [{ x: 100, y: 500 }], size: 14, text: "Checked\nनमस्ते" }),
];

test("every mark is saved as a real comment with its words and author", async () => {
  const { list } = await annotations(await saveMarkup(await sample(), options(all), loadFont));
  expect(list.map((a) => a.subtype)).toEqual(["Highlight", "Underline", "StrikeOut", "Ink", "Line", "Line", "Square", "Circle", "Text", "FreeText"]);
  expect(list[0].contentsObj.str).toBe("Ask about this");
  expect(list[8].contentsObj.str).toBe("किराया कब देना है?");
  expect(list.every((a) => a.titleObj.str === "Asha")).toBe(true);
  expect(list.every((a) => a.hasAppearance)).toBe(true);
});

test("marks land where they were drawn, on turned pages too", async () => {
  const box = { x: 40, y: 30, w: 100, h: 20 };
  for (const turn of [0, 90, 180, 270]) {
    const { page, list } = await annotations(await saveMarkup(await sample(turn), options([mark({ kind: "highlight", boxes: [box] }), mark({ kind: "text", size: 12, points: [{ x: 40, y: 30 }], text: "Hi" })]), loadFont));
    const view = page.getViewport({ scale: 1 });
    for (const a of list) {
      const [x0, y0] = view.convertToViewportPoint(a.rect[0], a.rect[1]);
      const [x1, y1] = view.convertToViewportPoint(a.rect[2], a.rect[3]);
      expect(Math.abs(Math.min(x0, x1) - 40), `${turn}`).toBeLessThan(1.5);
      expect(Math.abs(Math.min(y0, y1) - 30), `${turn}`).toBeLessThan(1.5);
    }
  }
});

test("flat marks are part of the page and leave no comments", async () => {
  const { page, list } = await annotations(await saveMarkup(await sample(), options(all, { output: "flat" }), loadFont));
  expect(list).toEqual([]);
  const text = (await page.getTextContent()).items.map((i) => ("str" in i ? i.str : "")).join(" ");
  expect(text).toContain("Rent is due");
  expect(text).toContain("Checked");
});

test("comments already in the file stay", async () => {
  const once = await saveMarkup(await sample(), options([all[0]]), loadFont);
  const { list } = await annotations(await saveMarkup(once.buffer as ArrayBuffer, options([all[6]]), loadFont));
  expect(list.map((a) => a.subtype)).toEqual(["Highlight", "Square"]);
});

test("dragging over words marks whole words, one box per line", () => {
  const words = [...splitWords("one two three", { x: 0, y: 0, w: 130, h: 10 }, (t) => t.length), ...splitWords("four five", { x: 0, y: 14, w: 90, h: 10 }, (t) => t.length)];
  expect(words).toHaveLength(5);
  expect(selectWords(words, { x: 45, y: 5 }, { x: 60, y: 5 })).toEqual([{ x: 40, y: 0, w: 30, h: 10 }]);
  const two = selectWords(words, { x: 20, y: 19 }, { x: 85, y: 5 });
  expect(two).toEqual([{ x: 80, y: 0, w: 50, h: 10 }, { x: 0, y: 14, w: 40, h: 10 }]);
  expect(nearWord(words, { x: 60, y: 200 })).toBe(false);
  expect(selectWords([], { x: 0, y: 0 }, { x: 1, y: 1 })).toEqual([]);
});

test("empty marks do not count", () => {
  expect(markupReady(mark({ kind: "note", points: [{ x: 1, y: 1 }] }))).toBe(false);
  expect(markupReady(mark({ kind: "rect", points: [{ x: 1, y: 1 }, { x: 2, y: 2 }] }))).toBe(false);
  expect(all.every(markupReady)).toBe(true);
});
