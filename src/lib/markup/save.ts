/** Writes marks into a PDF as real comments (ISO 32000 annotations), each with its own drawing. */
import { PDFDocument, PDFHexString, PDFName, PDFString, type PDFContext, type PDFPage, type PDFRef } from "@cantoo/pdf-lib";

import { pageFrame, type PageFrame } from "@/lib/page-geometry";

import { arrowHead, markupBounds, markupReady, type Box, type Markup, type MarkupOptions, type Point } from "./model";

type LoadFont = (file: string) => Promise<Uint8Array>;

/** From the page as shown to the page's own space. */
export function toPage(f: PageFrame, p: Point): Point {
  switch (f.rotation) {
    case 90:
      return { x: f.x + p.y, y: f.y + p.x };
    case 180:
      return { x: f.x + f.width - p.x, y: f.y + p.y };
    case 270:
      return { x: f.x + f.width - p.y, y: f.y + f.height - p.x };
    default:
      return { x: f.x + p.x, y: f.y + f.height - p.y };
  }
}

const n = (v: number) => String(Math.round(v * 100) / 100);
const at = (p: Point) => `${n(p.x)} ${n(p.y)}`;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const ink = (hex: string) => rgb(hex).map(n).join(" ");

function rectAround(points: Point[], pad: number): number[] {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
}

/** Top-left, top-right, bottom-left, bottom-right as read: the order readers expect in QuadPoints. */
const quad = (f: PageFrame, b: Box) =>
  [{ x: b.x, y: b.y }, { x: b.x + b.w, y: b.y }, { x: b.x, y: b.y + b.h }, { x: b.x + b.w, y: b.y + b.h }].map((p) => toPage(f, p));

/** A smooth line through the points: curves from middle to middle, bending at each point. */
function strokePath(points: Point[]): string {
  if (points.length < 3) return `${at(points[0])} m ${at(points[points.length - 1])} l`;
  const mid = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  let from = mid(points[0], points[1]);
  let path = `${at(points[0])} m ${at(from)} l`;
  for (let i = 1; i < points.length - 1; i++) {
    const c = points[i];
    const to = mid(c, points[i + 1]);
    const pull = (end: Point) => ({ x: end.x + (2 / 3) * (c.x - end.x), y: end.y + (2 / 3) * (c.y - end.y) });
    path += ` ${at(pull(from))} ${at(pull(to))} ${at(to)} c`;
    from = to;
  }
  return `${path} ${at(points[points.length - 1])} l`;
}

function ellipsePath(x0: number, y0: number, x1: number, y1: number): string {
  const [cx, cy, rx, ry] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2];
  const k = 0.5523;
  const p = (x: number, y: number) => at({ x: cx + rx * x, y: cy + ry * y });
  return `${p(1, 0)} m ${p(1, k)} ${p(k, 1)} ${p(0, 1)} c ${p(-k, 1)} ${p(-1, k)} ${p(-1, 0)} c ${p(-1, -k)} ${p(-k, -1)} ${p(0, -1)} c ${p(k, -1)} ${p(1, -k)} ${p(1, 0)} c h`;
}

type Drawn = { entries: Record<string, unknown>; rect: number[]; look: string; blend?: boolean };

/** What goes in the annotation and how it looks, for everything drawn straight on the page. */
function drawn(f: PageFrame, mark: Markup): Drawn {
  const w = mark.size;
  const stroke = `${ink(mark.color)} RG ${n(w)} w 1 J 1 j`;
  const border = { BS: { W: w, S: "S" } };
  switch (mark.kind) {
    case "highlight":
    case "underline":
    case "strike": {
      const quads = mark.boxes.map((box) => quad(f, box));
      const entries = { QuadPoints: quads.flat().flatMap((p) => [p.x, p.y]) };
      const rect = rectAround(quads.flat(), 1);
      if (mark.kind === "highlight") {
        const look = quads.map(([a, b, c, d]) => `${at(a)} m ${at(b)} l ${at(d)} l ${at(c)} l h f`).join("\n");
        return { entries: { Subtype: "Highlight", ...entries }, rect, look: `/B gs ${ink(mark.color)} rg\n${look}`, blend: true };
      }
      const share = mark.kind === "underline" ? 0.04 : 0.42;
      const lines = mark.boxes.map((b) => {
        const y = b.y + b.h * (1 - share);
        return `${n(Math.max(0.8, b.h * 0.07))} w ${at(toPage(f, { x: b.x, y }))} m ${at(toPage(f, { x: b.x + b.w, y }))} l S`;
      });
      return {
        entries: { Subtype: mark.kind === "underline" ? "Underline" : "StrikeOut", ...entries },
        rect,
        look: `${ink(mark.color)} RG\n${lines.join("\n")}`,
      };
    }
    case "pen": {
      const points = mark.points.map((p) => toPage(f, p));
      return {
        entries: { Subtype: "Ink", InkList: [points.flatMap((p) => [p.x, p.y])], ...border },
        rect: rectAround(points, w),
        look: `${stroke} ${strokePath(points)} S`,
      };
    }
    case "line":
    case "arrow": {
      const [a, b] = mark.points;
      const head = mark.kind === "arrow" ? arrowHead(a, b, w).map((p) => toPage(f, p)) : [];
      const [from, to] = [toPage(f, a), toPage(f, b)];
      return {
        entries: {
          Subtype: "Line",
          L: [from.x, from.y, to.x, to.y],
          LE: ["None", head.length ? "OpenArrow" : "None"],
          ...border,
        },
        rect: rectAround([from, to, ...head], w),
        look: `${stroke} ${at(from)} m ${at(to)} l S${head.length ? ` ${at(head[0])} m ${at(to)} l ${at(head[1])} l S` : ""}`,
      };
    }
    default: {
      const corners = mark.points.map((p) => toPage(f, p));
      const [x0, y0, x1, y1] = rectAround(corners, 0);
      const path = mark.kind === "rect" ? `${n(x0)} ${n(y0)} ${n(x1 - x0)} ${n(y1 - y0)} re` : ellipsePath(x0, y0, x1, y1);
      return {
        entries: { Subtype: mark.kind === "rect" ? "Square" : "Circle", ...border },
        rect: rectAround(corners, w / 2),
        look: `${stroke} ${path} S`,
      };
    }
  }
}

/** Turns a small upright drawing so it reads upright on a turned page. */
const upright = (f: PageFrame) => ({ 0: [1, 0, 0, 1, 0, 0], 90: [0, 1, -1, 0, 0, 0], 180: [-1, 0, 0, -1, 0, 0], 270: [0, -1, 1, 0, 0, 0] })[f.rotation] ?? [1, 0, 0, 1, 0, 0];

const boxRect = (f: PageFrame, b: Box) => rectAround([toPage(f, { x: b.x, y: b.y }), toPage(f, { x: b.x + b.w, y: b.y + b.h })], 0);

/** Typed words go through the document engine, so Hindi, Urdu and the rest are shaped as they should be. */
async function typed(doc: PDFDocument, f: PageFrame, mark: Markup, loadFont?: LoadFont) {
  const [{ renderFlow }, { textToBlocks }] = await Promise.all([import("@/lib/doc-render/flow"), import("@/lib/doc-render/text")]);
  const bounds = markupBounds(mark);
  // Room for wide letters, so a line never wraps where the person saw it run on.
  const box = { ...bounds, w: bounds.w * 1.6 + mark.size, h: bounds.h + mark.size };
  const blocks = textToBlocks(mark.text, { font: "sans", fontSize: mark.size, lineSpacing: 1 });
  for (const block of blocks) {
    if (block.kind !== "para") continue;
    block.inlines = block.inlines.map((inline) =>
      inline.kind === "text" ? { ...inline, style: { ...inline.style, color: mark.color.slice(1).toUpperCase() } } : inline,
    );
  }
  const margin = { top: 0, right: 0, bottom: 0, left: 0 };
  const page = await renderFlow(blocks, { width: box.w, height: box.h, margin }, { loadFont });
  const [look] = await doc.embedPdf(page.bytes, [0]);
  await look.embed();
  const form = doc.context.lookup(look.ref) as unknown as { dict: { set(key: PDFName, value: unknown): void } };
  form.dict.set(PDFName.of("Matrix"), doc.context.obj(upright(f)));
  const color = rgb(mark.color).map(n).join(" ");
  return {
    ref: look.ref,
    rect: boxRect(f, box),
    entries: { Subtype: "FreeText", DA: PDFString.of(`/Helv ${n(mark.size)} Tf ${color} rg`), IT: "FreeTextTypeWriter" },
  };
}

const NOTE_LOOK = (color: string) =>
  `${ink(color)} rg 0.2 0.2 0.2 RG 0.8 w 1 j 1 5 m 1 19 l 19 19 l 19 5 l 9 5 l 5 1 l 5 5 l h B 1 w 5 15 m 15 15 l S 5 12 m 15 12 l S 5 9 m 11 9 l S`;

function form(context: PDFContext, look: string, bbox: number[], extra: { matrix?: number[]; blend?: boolean } = {}): PDFRef {
  const stream = context.flateStream(look, {
    Type: "XObject",
    Subtype: "Form",
    BBox: bbox,
    ...(extra.matrix ? { Matrix: extra.matrix } : {}),
    Resources: extra.blend ? { ExtGState: { B: { Type: "ExtGState", BM: "Multiply", ca: 1 } } } : {},
  });
  return context.register(stream);
}

/** Draws the look into the page itself, the way a reader would show the comment. */
function flatten(page: PDFPage, look: PDFRef, rect: number[], bbox: number[], matrix: number[]) {
  const [a, b, c, d] = matrix;
  const corners = [[bbox[0], bbox[1]], [bbox[2], bbox[1]], [bbox[0], bbox[3]], [bbox[2], bbox[3]]].map(([x, y]) => [a * x + c * y, b * x + d * y]);
  const left = Math.min(...corners.map((p) => p[0]));
  const bottom = Math.min(...corners.map((p) => p[1]));
  const name = page.node.newXObject("Mark", look);
  const stream = page.doc.context.flateStream(`q 1 0 0 1 ${n(rect[0] - left)} ${n(rect[1] - bottom)} cm ${name.toString()} Do Q`);
  page.node.addContentStream(page.doc.context.register(stream));
}

export async function saveMarkup(bytes: ArrayBuffer, options: MarkupOptions, loadFont?: LoadFont): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
  const { context } = doc;
  const now = PDFString.fromDate(new Date());
  const author = options.author.trim();
  for (const mark of options.marks.filter(markupReady)) {
    const page = doc.getPage(mark.pageIndex);
    const f = pageFrame(page);
    let entries: Record<string, unknown>;
    let rect: number[];
    let bbox: number[];
    let matrix = [1, 0, 0, 1, 0, 0];
    let look: PDFRef;
    if (mark.kind === "text") {
      ({ ref: look, rect, entries } = await typed(doc, f, mark, loadFont));
      matrix = upright(f);
      const turned = f.rotation % 180 !== 0;
      const [w, h] = [rect[2] - rect[0], rect[3] - rect[1]];
      bbox = [0, 0, turned ? h : w, turned ? w : h];
    } else if (mark.kind === "note") {
      matrix = upright(f);
      bbox = [0, 0, 20, 20];
      rect = boxRect(f, markupBounds(mark));
      look = form(context, NOTE_LOOK(mark.color), bbox, { matrix });
      entries = { Subtype: "Text", Name: "Comment" };
    } else {
      const d = drawn(f, mark);
      ({ rect, entries } = d);
      bbox = rect;
      look = form(context, d.look, bbox, { blend: d.blend });
    }
    if (options.output === "flat") {
      flatten(page, look, rect, bbox, matrix);
      continue;
    }
    const annot = context.obj({
      Type: "Annot",
      ...(entries as Record<string, never>),
      Rect: rect,
      // Printed with the page.
      F: 4,
      NM: PDFString.of(mark.id),
      M: now,
      CreationDate: now,
      P: page.ref,
      AP: { N: look },
    });
    // Typed text has no colour of its own here: a C on it would paint the box behind the words.
    if (mark.kind !== "text") annot.set(PDFName.of("C"), context.obj(rgb(mark.color)));
    if (mark.text.trim()) annot.set(PDFName.of("Contents"), PDFHexString.fromText(mark.text.trim()));
    if (author) annot.set(PDFName.of("T"), PDFHexString.fromText(author));
    page.node.addAnnot(context.register(annot));
  }
  return doc.save({ useObjectStreams: true });
}
