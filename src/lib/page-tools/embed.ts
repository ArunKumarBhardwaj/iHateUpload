import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFPage,
  PDFStream,
  degrees,
  type PDFEmbeddedPage,
} from "@cantoo/pdf-lib";

import { normaliseTurn } from "./geometry";

export type Upright = {
  embedded: PDFEmbeddedPage;
  /** Size as shown, after the page's own /Rotate. */
  width: number;
  height: number;
  rotation: 0 | 90 | 180 | 270;
};

const HIDDEN = 2 | 32;

/**
 * Draws filled fields, stamps, signatures and comments into the page itself.
 * Only the drawing is embedded, so anything left as an annotation would be
 * missing from the sheet.
 */
function drawAnnotations(page: PDFPage) {
  const { context } = page.doc;
  const numbers = (value: unknown, fallback: number[]) => {
    if (!(value instanceof PDFArray) || value.size() !== fallback.length) return fallback;
    return value.asArray().map((v, i) => {
      const n = context.lookup(v);
      return n instanceof PDFNumber ? n.asNumber() : fallback[i];
    });
  };
  const ops: string[] = [];
  const annots = page.node.Annots();
  for (let i = 0; annots && i < annots.size(); i++) {
    const annot = annots.lookup(i);
    if (!(annot instanceof PDFDict)) continue;
    const kind = annot.lookup(PDFName.of("Subtype"))?.toString();
    const flags = annot.lookup(PDFName.of("F"));
    if (kind === "/Link" || kind === "/Popup") continue;
    if (flags instanceof PDFNumber && flags.asNumber() & HIDDEN) continue;
    const looks = annot.lookup(PDFName.of("AP"));
    if (!(looks instanceof PDFDict)) continue;
    let key = looks.get(PDFName.of("N"));
    const normal = looks.lookup(PDFName.of("N"));
    if (normal instanceof PDFDict && !(normal instanceof PDFStream)) {
      // A tick box keeps one drawing per state.
      const state = annot.lookup(PDFName.of("AS"));
      key = state instanceof PDFName ? normal.get(state) : undefined;
    }
    const form = key && context.lookup(key);
    if (!key || !(form instanceof PDFStream)) continue;

    const [bx0, by0, bx1, by1] = numbers(form.dict.lookup(PDFName.of("BBox")), [0, 0, 0, 0]);
    const [a, b, c, d, e, f] = numbers(form.dict.lookup(PDFName.of("Matrix")), [1, 0, 0, 1, 0, 0]);
    const [rx0, ry0, rx1, ry1] = numbers(annot.lookup(PDFName.of("Rect")), [0, 0, 0, 0]);
    const corners = [[bx0, by0], [bx1, by0], [bx0, by1], [bx1, by1]];
    const xs = corners.map(([x, y]) => a * x + c * y + e);
    const ys = corners.map(([x, y]) => b * x + d * y + f);
    const [left, bottom] = [Math.min(...xs), Math.min(...ys)];
    const [w, h] = [Math.max(...xs) - left, Math.max(...ys) - bottom];
    if (!w || !h) continue;
    const sx = Math.abs(rx1 - rx0) / w;
    const sy = Math.abs(ry1 - ry0) / h;
    const dx = Math.min(rx0, rx1) - left * sx;
    const dy = Math.min(ry0, ry1) - bottom * sy;
    const name = page.node.newXObject("Annot", key as never);
    ops.push(`q ${[sx, 0, 0, sy, dx, dy].map((n) => Number(n.toFixed(5))).join(" ")} cm ${name} Do Q`);
  }
  if (ops.length === 0) return;
  const old = page.node.get(PDFName.of("Contents"));
  const list = old && context.lookup(old);
  const streams = list instanceof PDFArray ? list.asArray() : old ? [old] : [];
  page.node.set(
    PDFName.of("Contents"),
    context.obj([
      context.register(context.stream("q\n")),
      ...streams,
      context.register(context.stream(`\nQ\n${ops.join("\n")}\n`)),
    ]),
  );
}

/**
 * Copies a page into `out` as a vector form. The visible area is the crop
 * box, and the page's /Rotate is remembered so it can be drawn upright.
 */
export async function embedUpright(
  out: PDFDocument,
  page: PDFPage,
): Promise<Upright> {
  drawAnnotations(page);
  // pdf-lib refuses pages with no content stream.
  if (!page.node.has(PDFName.of("Contents"))) {
    page.drawRectangle({ x: 0, y: 0, width: 0.01, height: 0.01, opacity: 0 });
  }
  const crop = page.getCropBox();
  const embedded = await out.embedPage(page, {
    left: crop.x,
    bottom: crop.y,
    right: crop.x + crop.width,
    top: crop.y + crop.height,
  });
  const rotation = normaliseTurn(page.getRotation().angle);
  const turned = rotation === 90 || rotation === 270;
  return {
    embedded,
    width: turned ? crop.height : crop.width,
    height: turned ? crop.width : crop.height,
    rotation,
  };
}

/** Draws an embedded page with its visual bottom-left at (x, y), scaled by sx and sy. */
export function drawUpright(
  target: PDFPage,
  up: Upright,
  x: number,
  y: number,
  sx: number,
  sy = sx,
) {
  // sx and sy are visual scales; a quarter turn swaps which content axis they hit.
  const swap = up.rotation === 90 || up.rotation === 270;
  const xScale = swap ? sy : sx;
  const yScale = swap ? sx : sy;
  const w = up.embedded.width * xScale;
  const h = up.embedded.height * yScale;
  const base = { xScale, yScale };
  switch (up.rotation) {
    case 0:
      target.drawPage(up.embedded, { ...base, x, y });
      break;
    case 90:
      target.drawPage(up.embedded, {
        ...base,
        x,
        y: y + w,
        rotate: degrees(-90),
      });
      break;
    case 180:
      target.drawPage(up.embedded, {
        ...base,
        x: x + w,
        y: y + h,
        rotate: degrees(180),
      });
      break;
    case 270:
      target.drawPage(up.embedded, {
        ...base,
        x: x + h,
        y,
        rotate: degrees(90),
      });
      break;
  }
}
