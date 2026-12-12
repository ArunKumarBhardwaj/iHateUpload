import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNumber, type PDFPage } from "@cantoo/pdf-lib";

import { PT_PER_MM, normaliseTurn } from "./geometry";

export type MarginSettings = {
  /** Millimetres, as the page is shown. */
  top: number;
  right: number;
  bottom: number;
  left: number;
  /** Grow the sheet, or keep the sheet and shrink what is on it. */
  mode: "enlarge" | "shrink";
  /** Swap left and right on even pages, so the wide side is always at the spine. */
  mirror: boolean;
  /** Empty or "all" changes every page. */
  range: string;
};

export const DEFAULT_MARGINS: MarginSettings = {
  top: 15,
  right: 15,
  bottom: 15,
  left: 15,
  mode: "enlarge",
  mirror: false,
  range: "",
};

type Sides = { top: number; right: number; bottom: number; left: number };

/** Sides of the page as stored, given sides of the page as shown. */
export function storedSides(shown: Sides, rotation: number): Sides {
  const { top, right, bottom, left } = shown;
  switch (normaliseTurn(rotation)) {
    case 0:
      return shown;
    case 90:
      return { left: top, top: right, right: bottom, bottom: left };
    case 180:
      return { top: bottom, right: left, bottom: top, left: right };
    default:
      return { right: top, bottom: right, left: bottom, top: left };
  }
}

/** Moves and scales the clickable areas along with the drawing under them. */
function moveAnnotations(page: PDFPage, scale: number, dx: number, dy: number) {
  const annots = page.node.Annots();
  if (!annots) return;
  for (let i = 0; i < annots.size(); i++) {
    const dict = annots.lookup(i);
    if (!(dict instanceof PDFDict)) continue;
    for (const name of ["Rect", "QuadPoints", "Vertices", "L", "CL"]) {
      const points = dict.lookup(PDFName.of(name));
      if (!(points instanceof PDFArray)) continue;
      const moved = points.asArray().map((item, k) => {
        const n = page.doc.context.lookup(item);
        return n instanceof PDFNumber ? n.asNumber() * scale + (k % 2 === 0 ? dx : dy) : 0;
      });
      dict.set(PDFName.of(name), page.doc.context.obj(moved));
    }
  }
}

/**
 * Edits the pages where they are instead of redrawing them, so links, form
 * fields, bookmarks and selectable text all survive. The old drawing is
 * clipped to what was visible: growing the sheet must not reveal what a crop
 * had hidden.
 */
export function addMargins(doc: PDFDocument, s: MarginSettings, pages: number[]) {
  const { context } = doc;
  for (const index of pages) {
    const page = doc.getPage(index);
    const swap = s.mirror && index % 2 === 1;
    const shown = {
      top: s.top * PT_PER_MM,
      bottom: s.bottom * PT_PER_MM,
      left: (swap ? s.right : s.left) * PT_PER_MM,
      right: (swap ? s.left : s.right) * PT_PER_MM,
    };
    const m = storedSides(shown, page.getRotation().angle);
    const box = page.getCropBox();

    let scale = 1;
    let dx = 0;
    let dy = 0;
    if (s.mode === "shrink") {
      const innerW = box.width - m.left - m.right;
      const innerH = box.height - m.top - m.bottom;
      if (innerW < 10 || innerH < 10) {
        throw new Error(`The margins leave no room on page ${index + 1}.`);
      }
      scale = Math.min(innerW / box.width, innerH / box.height);
      dx = box.x + m.left + (innerW - box.width * scale) / 2 - box.x * scale;
      dy = box.y + m.bottom + (innerH - box.height * scale) / 2 - box.y * scale;
    }

    if (page.node.Contents()) {
      const n = (value: number) => Number(value.toFixed(4));
      const start = context.register(
        context.stream(
          `q ${n(scale)} 0 0 ${n(scale)} ${n(dx)} ${n(dy)} cm ${n(box.x)} ${n(box.y)} ${n(box.width)} ${n(box.height)} re W n q\n`,
        ),
      );
      const end = context.register(context.stream("\nQ Q"));
      // A fresh list: pages may share one, and a lone stream is not a list at all.
      const old = page.node.get(PDFName.of("Contents"));
      const list = context.lookup(old);
      const streams = list instanceof PDFArray ? list.asArray() : old ? [old] : [];
      page.node.set(PDFName.of("Contents"), context.obj([start, ...streams, end]));
    }

    if (s.mode === "enlarge") {
      const grown = [
        box.x - m.left,
        box.y - m.bottom,
        box.width + m.left + m.right,
        box.height + m.top + m.bottom,
      ] as const;
      page.setMediaBox(...grown);
      page.setCropBox(...grown);
    } else moveAnnotations(page, scale, dx, dy);
  }
}
