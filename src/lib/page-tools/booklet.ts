import { PDFDocument } from "@cantoo/pdf-lib";

import { drawUpright, embedUpright, type Upright } from "./embed";
import { PAPER, PT_PER_MM } from "./geometry";
import type { NupPaper } from "./types";

export type BookletSettings = {
  /** "source" makes a sheet exactly two pages wide. */
  paper: "source" | NupPaper;
  /** Millimetres around the sheet. */
  margin: number;
  /** Millimetres left free at the fold. */
  gutter: number;
  /** Right-bound booklets read right to left: Arabic, Hebrew, Urdu, manga. */
  binding: "left" | "right";
};

export const DEFAULT_BOOKLET: BookletSettings = {
  paper: "source",
  margin: 0,
  gutter: 0,
  binding: "left",
};

/** Page index on each half of each printed side, or null for a blank. Front, back, front, back. */
export function bookletSides(
  pages: number,
  binding: BookletSettings["binding"],
): [left: number | null, right: number | null][] {
  const total = Math.ceil(pages / 4) * 4;
  const at = (i: number) => (i < pages ? i : null);
  const sides: [number | null, number | null][] = [];
  for (let sheet = 0; sheet < total / 4; sheet++) {
    const low = sheet * 2;
    const high = total - 1 - low;
    sides.push([at(high), at(low)], [at(low + 1), at(high - 1)]);
  }
  return binding === "left" ? sides : sides.map(([left, right]) => [right, left]);
}

export async function buildBooklet(
  source: PDFDocument,
  s: BookletSettings,
  onProgress?: (ratio: number) => void,
): Promise<PDFDocument> {
  const out = await PDFDocument.create();
  const pages: Upright[] = [];
  for (const page of source.getPages()) pages.push(await embedUpright(out, page));
  const margin = s.margin * PT_PER_MM;
  const gutter = s.gutter * PT_PER_MM;

  let sheetW: number;
  let sheetH: number;
  if (s.paper === "source") {
    sheetW = 2 * Math.max(...pages.map((p) => p.width)) + 2 * margin + gutter;
    sheetH = Math.max(...pages.map((p) => p.height)) + 2 * margin;
  } else {
    [sheetH, sheetW] = PAPER[s.paper];
  }
  const halfW = (sheetW - 2 * margin - gutter) / 2;
  const halfH = sheetH - 2 * margin;
  if (halfW < 10 || halfH < 10) throw new Error("The margins leave no room for the pages.");

  const sides = bookletSides(pages.length, s.binding);
  sides.forEach((side, i) => {
    const sheet = out.addPage([sheetW, sheetH]);
    side.forEach((index, half) => {
      if (index === null) return;
      const page = pages[index];
      const scale = Math.min(halfW / page.width, halfH / page.height);
      const w = page.width * scale;
      // Pages hug the fold, so both halves meet there whatever their size.
      const x = half === 0 ? margin + halfW - w : margin + halfW + gutter;
      drawUpright(sheet, page, x, margin + (halfH - page.height * scale) / 2, scale);
    });
    onProgress?.((i + 1) / sides.length);
  });
  return out;
}
