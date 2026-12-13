/**
 * Shared PDF output for every "document to PDF" converter. A converter maps its format into
 * blocks (word-to-pdf/model) or straight into positioned drawing commands, and this file embeds
 * fonts and images and draws the commands as real, selectable PDF text.
 */
import { visualOrder } from "../word-to-pdf/bidi";
import { PDFDocument, PDFHexString, PDFName, PDFNumber, PDFString, clip, concatTransformationMatrix, endPath, popGraphicsState, pushGraphicsState, rectangle, rgb, type PDFArray, type PDFDict, type PDFImage, type PDFObject, type PDFRef } from "@cantoo/pdf-lib";

import { FontSet } from "../word-to-pdf/fonts";
import type { Cmd, FontKey, Measurer } from "../word-to-pdf/layout";
import type { Block, Inline } from "../word-to-pdf/model";
import { MATH_MIME, mathArtOf } from "./math-art";

export interface EngineOptions {
  /** Returns the bytes of a bundled font file, e.g. "LiberationSans-Regular.ttf". */
  loadFont?: (file: string) => Promise<Uint8Array>;
  /** Converts an image PDF cannot embed (gif, bmp, ...) to PNG bytes. */
  rasterise?: (data: Uint8Array, mime: string) => Promise<Uint8Array | null>;
  /** The PDF's bookmarks, top to bottom; each opens the page its anchor landed on. */
  outline?: OutlineEntry[];
}

export interface OutlineEntry {
  title: string;
  /** 1 is the top level */
  level: number;
  /** a paragraph's `anchor` */
  anchor: number;
}

/** Bookmarks, and links whose address is "#" and an anchor's number: both need the pages to exist. */
function addTargets(doc: PDFDocument, pages: OutPage[], outline: OutlineEntry[]) {
  const ctx = doc.context;
  const refs = doc.getPages().map((p) => p.ref);
  const places = new Map<number, PDFArray>();
  pages.forEach((p, i) => {
    for (const c of p.cmds) if (c.t === "anchor" && !places.has(c.id)) places.set(c.id, ctx.obj([refs[i], "XYZ", null, p.height - c.y + 6, null]));
  });
  pages.forEach((p, i) => {
    for (const c of p.cmds) {
      const dest = c.t === "link" && /^#\d+$/.test(c.href) ? places.get(Number(c.href.slice(1))) : undefined;
      if (c.t !== "link" || !dest) continue;
      const Rect = [c.x, p.height - c.y - c.h, c.x + c.w, p.height - c.y];
      doc.getPage(i).node.addAnnot(ctx.register(ctx.obj({ Type: "Annot", Subtype: "Link", Rect, Border: [0, 0, 0], Dest: dest })));
    }
  });

  type Node = { ref: PDFRef; dict: PDFDict; level: number; kids: Node[] };
  const root: Node = { ref: ctx.nextRef(), dict: ctx.obj({ Type: "Outlines" }), level: 0, kids: [] };
  const stack = [root];
  for (const entry of outline) {
    const dest = places.get(entry.anchor);
    if (!dest) continue;
    const node: Node = { ref: ctx.nextRef(), dict: ctx.obj({ Title: PDFHexString.fromText(entry.title), Dest: dest }), level: entry.level, kids: [] };
    while (stack[stack.length - 1].level >= entry.level) stack.pop();
    stack[stack.length - 1].kids.push(node);
    stack.push(node);
  }
  if (!root.kids.length) return;
  const close = (node: Node) => {
    const set = (key: string, value: PDFObject) => node.dict.set(PDFName.of(key), value);
    node.kids.forEach((kid, i) => {
      kid.dict.set(PDFName.of("Parent"), node.ref);
      if (i > 0) kid.dict.set(PDFName.of("Prev"), node.kids[i - 1].ref);
      if (i < node.kids.length - 1) kid.dict.set(PDFName.of("Next"), node.kids[i + 1].ref);
      close(kid);
    });
    if (node.kids.length) {
      set("First", node.kids[0].ref);
      set("Last", node.kids[node.kids.length - 1].ref);
      // A minus sign keeps the lower levels folded until they are opened.
      set("Count", PDFNumber.of(node === root ? node.kids.length : -node.kids.length));
    }
    ctx.assign(node.ref, node.dict);
  };
  close(root);
  doc.catalog.set(PDFName.of("Outlines"), root.ref);
  doc.catalog.set(PDFName.of("PageMode"), PDFName.of("UseOutlines"));
}

/** One finished page: size in points and top-down drawing commands. */
export interface OutPage {
  width: number;
  height: number;
  cmds: Cmd[];
  /** hex RRGGBB page background */
  bg?: string;
}

export type PageBuilder = (measure: Measurer, lineFactor: (key: FontKey) => number) => OutPage[];

export function toArrayBuffer(u: Uint8Array): ArrayBuffer {
  return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength) as ArrayBuffer;
}

export function* walkInlines(blocks: Block[]): Generator<{ inl: Inline; list: Inline[]; bold: boolean }> {
  for (const b of blocks) {
    if (b.kind === "para") {
      for (const inl of [...b.inlines]) yield { inl, list: b.inlines, bold: b.heading > 0 };
    } else if (b.kind === "table") {
      for (const row of b.rows) for (const cell of row.cells) yield* walkInlines(cell.blocks);
      for (const pic of b.pictures ?? []) for (const inl of [...pic.inlines]) yield { inl, list: pic.inlines, bold: false };
    }
  }
}

export function defaultLoadFont(file: string): Promise<Uint8Array> {
  return fetch(`/fonts/${file}`).then(async (r) => {
    if (!r.ok) throw new Error(`font ${file}: ${r.status}`);
    return new Uint8Array(await r.arrayBuffer());
  });
}

/** Browser-only: decode gif/bmp/webp/... to PNG through a canvas. */
export async function browserRasterise(data: Uint8Array, mime: string): Promise<Uint8Array | null> {
  if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas === "undefined") return null;
  try {
    const bmp = await createImageBitmap(new Blob([toArrayBuffer(data)], { type: mime }));
    const canvas = new OffscreenCanvas(bmp.width, bmp.height);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0);
    const blob = await canvas.convertToBlob({ type: "image/png" });
    return new Uint8Array(await blob.arrayBuffer());
  } catch {
    return null;
  }
}

export function hex(c: string | undefined) {
  if (!c || !/^[0-9a-f]{6}$/i.test(c)) return rgb(0, 0, 0);
  return rgb(parseInt(c.slice(0, 2), 16) / 255, parseInt(c.slice(2, 4), 16) / 255, parseInt(c.slice(4, 6), 16) / 255);
}

/** Embed one image; returns the PDF image and the (possibly re-encoded) bytes, or undefined. */
export async function embedImage(
  doc: PDFDocument,
  data: Uint8Array,
  mime: string,
  rasterise: NonNullable<EngineOptions["rasterise"]>,
): Promise<{ img: PDFImage; bytes: Uint8Array; mime: string } | undefined> {
  try {
    if (mime === "image/png") return { img: await doc.embedPng(data), bytes: data, mime };
    if (mime === "image/jpeg" || mime === "image/jpg") return { img: await doc.embedJpg(data), bytes: data, mime };
    const png = await rasterise(data, mime);
    if (png) return { img: await doc.embedPng(png), bytes: png, mime: "image/png" };
  } catch {
    /* fall through */
  }
  return undefined;
}

/**
 * Embed every picture in the blocks so layout knows its natural size. Pictures that cannot be
 * embedded are removed. `extents` are sizes from the source file, used when one per picture.
 */
export async function embedBlockImages(
  doc: PDFDocument,
  blocks: Block[],
  opts: EngineOptions,
  warnings: string[],
  extents?: { w: number; h: number }[],
): Promise<Map<Uint8Array, PDFImage>> {
  const images = new Map<Uint8Array, PDFImage>();
  const rasterise = opts.rasterise ?? browserRasterise;
  let dropped = 0;
  const pending: Promise<void>[] = [];
  const pictures = [...walkInlines(blocks)].filter((w) => w.inl.kind === "image" && w.inl.mime !== MATH_MIME);
  const use = extents && extents.length === pictures.length ? extents : undefined;
  let picIndex = 0;
  for (const { inl, list } of pictures) {
    if (inl.kind !== "image") continue;
    const extent = use?.[picIndex++];
    pending.push(
      (async () => {
        const e = await embedImage(doc, inl.data, inl.mime, rasterise);
        if (e) {
          images.set(e.bytes, e.img);
          inl.data = e.bytes;
          inl.mime = e.mime;
          const sized = !!extent && extent.w > 0 && extent.h > 0;
          if (sized || !inl.width || !inl.height) {
            inl.width = sized ? extent.w : e.img.width * 0.75;
            inl.height = sized ? extent.h : e.img.height * 0.75;
          }
        } else {
          dropped++;
          list.splice(list.indexOf(inl), 1);
        }
      })(),
    );
  }
  await Promise.all(pending);
  if (dropped) warnings.push(`${dropped} image${dropped === 1 ? "" : "s"} in a format PDF cannot embed were skipped.`);
  return images;
}

/**
 * Lay out with a measuring pass first (to learn which fonts the text needs), load them, then lay
 * out for real and draw. Returns the PDF bytes.
 */
export async function renderPages(
  doc: PDFDocument,
  build: PageBuilder,
  images: Map<Uint8Array, PDFImage>,
  opts: EngineOptions,
  warnings: string[],
  fallbackSize: [number, number] = [595.28, 841.89],
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const fonts = new FontSet(doc);
  const recorded = new Map<string, { text: string; key: FontKey }>();
  build(
    (text, key, size) => {
      recorded.set(`${key.family}|${key.bold}|${key.italic}|${text}`, { text, key });
      return text.length * size * 0.5;
    },
    () => 1.22,
  );
  await fonts.prepare(recorded.values(), opts.loadFont ?? defaultLoadFont);
  const pages = build((text, key, size) => fonts.width(text, key, size), (key) => fonts.lineFactor(key));
  await fonts.ensure(
    pages.flatMap((p) =>
      p.cmds.flatMap((c) =>
        c.t === "text" ? [{ text: c.text, key: { family: c.family, bold: c.bold, italic: c.italic } }] : [],
      ),
    ),
  );
  for (const laid of pages) {
    const page = doc.addPage([laid.width, laid.height]);
    if (laid.bg) page.drawRectangle({ x: 0, y: 0, width: laid.width, height: laid.height, color: hex(laid.bg) });
    for (const c of laid.cmds) drawCmd(page, c, laid.height, doc, fonts, images);
  }
  if (!pages.length) doc.addPage(fallbackSize);
  addTargets(doc, pages, opts.outline ?? []);
  warnings.push(...fonts.summary());
  const bytes = await doc.save({ useObjectStreams: true });
  return { bytes, pageCount: doc.getPageCount() };
}

export function drawCmd(
  page: ReturnType<PDFDocument["addPage"]>,
  c: Cmd,
  H: number,
  doc: PDFDocument,
  fonts: FontSet,
  images: Map<Uint8Array, PDFImage>,
) {
  switch (c.t) {
    case "text": {
      const key = { family: c.family, bold: c.bold, italic: c.italic };
      const color = hex(c.color);
      // rotated text is drawn at the origin of a coordinate system turned about its start
      let x0 = c.x;
      let base = H - c.y;
      if (c.rotate) {
        const a = (c.rotate * Math.PI) / 180;
        page.pushOperators(pushGraphicsState(), concatTransformationMatrix(Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x0, base));
        x0 = 0;
        base = 0;
      }
      let x = x0;
      for (const seg of visualOrder(fonts.segments(c.text, key).filter((s) => s.text), (s) => fonts.isRtl(s.face, s.text))) {
        if (seg.face.draw) seg.face.draw(page, seg.text, x, base, c.size, color);
        else page.drawText(seg.text, { x, y: base, size: c.size, font: seg.face.pdfFont(), color });
        x += seg.face.advance(seg.text, c.size);
      }
      const w = x - x0;
      if (w > 0 && (c.underline || c.strike)) {
        const thickness = Math.max(0.5, c.size * 0.06);
        if (c.underline) {
          const y = base - c.size * 0.14;
          page.drawLine({ start: { x: x0, y }, end: { x: x0 + w, y }, thickness, color });
        }
        if (c.strike) {
          const y = base + c.size * 0.28;
          page.drawLine({ start: { x: x0, y }, end: { x: x0 + w, y }, thickness, color });
        }
      }
      if (c.rotate) page.pushOperators(popGraphicsState());
      return;
    }
    case "line":
      page.drawLine({
        start: { x: c.x1, y: H - c.y1 },
        end: { x: c.x2, y: H - c.y2 },
        thickness: c.width,
        color: hex(c.color),
        dashArray: c.dash,
      });
      return;
    case "rect": {
      const o: Parameters<typeof page.drawRectangle>[0] = { x: c.x, y: H - c.y - c.h, width: c.w, height: c.h };
      if (c.fill) o.color = hex(c.fill);
      if (c.stroke) {
        o.borderColor = hex(c.stroke);
        o.borderWidth = c.strokeWidth ?? 1;
      }
      page.drawRectangle(o);
      return;
    }
    case "shape": {
      const H2 = H;
      const opts: Parameters<typeof page.drawSvgPath>[1] = { x: 0, y: H2, scale: 1 };
      if (c.fill) opts.color = hex(c.fill);
      if (c.stroke) {
        opts.borderColor = hex(c.stroke);
        opts.borderWidth = c.strokeWidth ?? 1;
      }
      page.drawSvgPath(c.path, opts);
      return;
    }
    case "image": {
      if (c.mime === MATH_MIME) {
        const art = mathArtOf(c.data);
        if (!art) return;
        const color = hex(c.color);
        const scale = c.w / art.w;
        for (const p of art.paths) {
          const o: Parameters<typeof page.drawSvgPath>[1] = { x: c.x, y: H - c.y, scale };
          if (p.stroke) {
            o.borderColor = color;
            o.borderWidth = p.stroke; // em units: the path scale applies to the line width too
          } else o.color = color;
          page.drawSvgPath(p.d, o);
        }
        return;
      }
      const img = images.get(c.data);
      if (!img) return;
      if (c.clip) {
        const k = c.clip;
        page.pushOperators(pushGraphicsState(), rectangle(k.x, H - k.y - k.h, k.w, k.h), clip(), endPath());
      }
      page.drawImage(img, { x: c.x, y: H - c.y - c.h, width: c.w, height: c.h });
      if (c.clip) page.pushOperators(popGraphicsState());
      return;
    }
    case "link": {
      // inside the document: added once every page is there
      if (c.href.startsWith("#")) return;
      const ref = doc.context.register(
        doc.context.obj({
          Type: "Annot",
          Subtype: "Link",
          Rect: [c.x, H - c.y - c.h, c.x + c.w, H - c.y],
          Border: [0, 0, 0],
          A: { Type: "Action", S: "URI", URI: PDFString.of(encodeURI(c.href)) },
        }),
      );
      page.node.addAnnot(ref);
      return;
    }
    case "anchor":
      return;
  }
}
