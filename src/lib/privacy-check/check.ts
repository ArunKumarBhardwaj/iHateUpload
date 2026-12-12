/** Looks for everything a PDF gives away that its reader would not notice on the page. */
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFRef, PDFString, type PDFObject } from "@cantoo/pdf-lib";
import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

import { readPhotoMetadata } from "@/lib/image-tools/photo-metadata";
import { readAttachments } from "@/lib/pdf-attachments";
import { readPdfInfo } from "@/lib/pdf-info";
import { readMetadata } from "@/lib/pdf-meta";
import { itemsToLines } from "@/lib/pdf-text";
import { loadPdfJs } from "@/lib/pdfjs";
import { PII_CATEGORIES, detectPii, type PiiCategory } from "@/lib/pii-detect";
import { formatPageList } from "@/lib/tool-options";
import { drawPage, type MakeSurface } from "./draw";
import { findHiddenText, type HiddenText, type TextPiece } from "./hidden";

/** "leak": the page looks safe but is not. "trace": extra details travel along. "seen": on the page for anyone to read. */
export type Finding = { level: "leak" | "trace" | "seen"; title: string; lines: string[] };
/** Parts of a page, 0 to 1 from the top left. */
export type Area = { x: number; y: number; w: number; h: number };
export type PrivacyCheck = {
  pages: number;
  findings: Finding[];
  /** Pages that only become safe once they are a picture, with the areas to black out on them. */
  redraw: Map<number, Area[]>;
  signed: boolean;
};

const N = PDFName.of;
const SCALE = 2;
const MAX_LINES = 12;
const MAX_VERSIONS = 5;

const clip = (text: string, max = 90) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
const capped = (lines: string[]) =>
  lines.length > MAX_LINES ? [...lines.slice(0, MAX_LINES), `and ${lines.length - MAX_LINES} more`] : lines;
const tight = (text: string) => text.replace(/\s+/g, "");
const textOf = (value: PDFObject | undefined) =>
  value instanceof PDFString || value instanceof PDFHexString ? value.decodeText().trim() : "";
export const subtypeOf = (dict: PDFDict) => {
  const value = dict.lookup(N("Subtype"));
  return value instanceof PDFName ? value.decodeText() : "";
};

export function annotsOf(doc: PDFDocument, index: number): { raw: PDFObject; dict: PDFDict }[] {
  const list = doc.getPage(index).node.lookup(N("Annots"));
  if (!(list instanceof PDFArray)) return [];
  return list.asArray().flatMap((raw) => {
    const dict = doc.context.lookup(raw);
    return dict instanceof PDFDict ? [{ raw, dict }] : [];
  });
}

/** Where each saved version of the file ends, oldest first, without the current one. */
export function earlierVersions(bytes: Uint8Array): number[] {
  const ends: number[] = [];
  // "%%EOF"
  for (let i = bytes.indexOf(0x25); i >= 0 && i < bytes.length - 4; i = bytes.indexOf(0x25, i + 1)) {
    if (bytes[i + 1] === 0x25 && bytes[i + 2] === 0x45 && bytes[i + 3] === 0x4f && bytes[i + 4] === 0x46) ends.push(i + 5);
  }
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 1024));
  // A web-optimised file has a marker after its first page that is not a version.
  if (/\/Linearized\b/.test(head)) ends.shift();
  return ends.slice(0, -1);
}

async function textOfVersion(bytes: Uint8Array): Promise<string[] | null> {
  const { getDocument } = await loadPdfJs();
  try {
    const doc = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
    try {
      const lines: string[] = [];
      for (let n = 1; n <= doc.numPages; n++) {
        const content = await (await doc.getPage(n)).getTextContent();
        lines.push(...itemsToLines(content.items).split("\n"));
      }
      return lines;
    } finally {
      await doc.loadingTask.destroy();
    }
  } catch {
    return null;
  }
}

async function piecesOf(page: PDFPageProxy): Promise<{ pieces: TextPiece[]; text: string }> {
  const content = await page.getTextContent();
  const pieces = content.items.flatMap((item) => {
    if (!("str" in item)) return [];
    const style = content.styles[item.fontName];
    return [{ str: item.str, dir: item.dir, width: item.width, transform: item.transform as number[], fontFamily: style?.fontFamily ?? "sans-serif", vertical: style?.vertical === true }];
  });
  return { pieces, text: itemsToLines(content.items) };
}

/** Past this size a second copy in memory is not worth the rare find. */
const MAX_WIDE = 60 * 1024 * 1024;

/** pdf.js leaves out text beyond the page's edge, so it is read from a copy with bigger pages. */
async function widePages(bytes: Uint8Array): Promise<PDFDocumentProxy | null> {
  if (bytes.length > MAX_WIDE) return null;
  const { getDocument } = await loadPdfJs();
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    for (const page of doc.getPages()) {
      const { x, y, width, height } = page.getCropBox();
      const box = [x - width, y - height, width * 3, height * 3] as const;
      page.setMediaBox(...box);
      page.setCropBox(...box);
    }
    return await getDocument({ data: await doc.save({ updateFieldAppearances: false }), verbosity: 0 }).promise;
  } catch {
    return null;
  }
}

/** Layers that are switched off when the file opens, and the pages that carry them. */
function hiddenLayers(doc: PDFDocument) {
  const props = doc.catalog.lookup(N("OCProperties"));
  const names: string[] = [];
  const pages = new Set<number>();
  if (!(props instanceof PDFDict)) return { names, pages };
  const config = props.lookup(N("D"));
  const all = props.lookup(N("OCGs"));
  const list = (value: PDFObject | undefined) =>
    value instanceof PDFArray ? value.asArray().filter((r): r is PDFRef => r instanceof PDFRef) : [];
  const off = new Set<PDFRef>();
  if (config instanceof PDFDict) {
    const base = config.lookup(N("BaseState"));
    if (base instanceof PDFName && base.decodeText() === "OFF") {
      for (const ref of list(all)) off.add(ref);
      for (const ref of list(config.lookup(N("ON")))) off.delete(ref);
    }
    for (const ref of list(config.lookup(N("OFF")))) off.add(ref);
  }
  for (const ref of off) {
    const dict = doc.context.lookup(ref);
    if (dict instanceof PDFDict) names.push(textOf(dict.lookup(N("Name"))) || "Unnamed layer");
  }
  if (off.size > 0) {
    doc.getPages().forEach((page, index) => {
      const seen = new Set<PDFObject>();
      const queue: (PDFObject | undefined)[] = [page.node.Resources(), page.node.get(N("Annots"))];
      while (queue.length) {
        const next = queue.pop();
        if (!next || seen.has(next)) continue;
        seen.add(next);
        if (next instanceof PDFRef) {
          if (off.has(next)) {
            pages.add(index);
            return;
          }
          queue.push(doc.context.lookup(next));
        } else if (next instanceof PDFArray) queue.push(...next.asArray());
        else if (next instanceof PDFDict || next instanceof PDFRawStream) {
          const dict = next instanceof PDFDict ? next : next.dict;
          for (const [key, value] of dict.entries()) if (key !== N("Parent") && key !== N("P")) queue.push(value);
        }
      }
    });
  }
  return { names, pages };
}

/** Photos keep their camera details when they are placed in a PDF. Only plain JPEGs carry them. */
export function photosIn(doc: PDFDocument): { ref: PDFRef; stream: PDFRawStream }[] {
  return doc.context.enumerateIndirectObjects().flatMap(([ref, object]) => {
    if (!(object instanceof PDFRawStream) || subtypeOf(object.dict) !== "Image") return [];
    const filter = object.dict.lookup(N("Filter"));
    const only = filter instanceof PDFArray && filter.size() === 1 ? filter.lookup(0) : filter;
    return only === N("DCTDecode") ? [{ ref, stream: object }] : [];
  });
}

const WHERE: Record<HiddenText["where"], string> = {
  dark: "under a dark area",
  blank: "where the page looks blank",
  outside: "outside the edge of the page",
};

const onPages = (pages: Iterable<number>) => {
  const list = [...new Set(pages)];
  return `page${list.length === 1 ? "" : "s"} ${formatPageList(list)}`;
};

/** `original` is the file as it came; `bytes` is the same file with any restrictions lifted. */
export async function checkPrivacy(
  original: Uint8Array,
  bytes: Uint8Array,
  make: MakeSurface,
  onProgress: (ratio: number) => void = () => {},
): Promise<PrivacyCheck> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const info = await readPdfInfo(bytes);
  const { getDocument } = await loadPdfJs();
  const view: PDFDocumentProxy = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
  const wide = await widePages(bytes);
  const findings: Finding[] = [];
  const redraw = new Map<number, Area[]>();
  const add = (level: Finding["level"], title: string, lines: string[]) => {
    if (lines.length > 0) findings.push({ level, title, lines: capped(lines) });
  };

  const hidden: string[] = [];
  const marks: number[] = [];
  const pageText: string[] = [];
  try {
    for (let p = 0; p < view.numPages; p++) {
      const page = await view.getPage(p + 1);
      const { pieces, text } = await piecesOf(wide ? await wide.getPage(p + 1) : page);
      pageText.push(text);
      if (pieces.some((piece) => piece.str.trim())) {
        const { surface, viewport } = await drawPage(page, SCALE, make);
        const { ctx, canvas } = surface;
        const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const widths = new Map<string, number>();
        const found = findHiddenText(pieces, viewport.transform, pixels, (char, family) => {
          const key = `${family}|${char}`;
          let width = widths.get(key);
          if (width === undefined) {
            ctx.font = `100px ${family}`;
            widths.set(key, (width = ctx.measureText(char).width));
          }
          return width;
        });
        surface.free();
        for (const { text: lost, where } of found) hidden.push(`Page ${p + 1}, ${WHERE[where]}: “${clip(lost)}”`);
        if (found.length > 0) redraw.set(p, []);
      }
      const natural = page.getViewport({ scale: 1 });
      for (const { dict } of annotsOf(doc, p)) {
        if (subtypeOf(dict) !== "Redact") continue;
        marks.push(p);
        const areas = redraw.get(p) ?? [];
        redraw.set(p, areas);
        for (const [a, b, c, d] of markBoxes(dict)) {
          const [x0, y0] = natural.convertToViewportPoint(a, b) as number[];
          const [x1, y1] = natural.convertToViewportPoint(c, d) as number[];
          areas.push({
            x: Math.min(x0, x1) / natural.width,
            y: Math.min(y0, y1) / natural.height,
            w: Math.abs(x1 - x0) / natural.width,
            h: Math.abs(y1 - y0) / natural.height,
          });
        }
      }
      page.cleanup();
      onProgress((p + 1) / view.numPages);
    }
  } finally {
    await view.loadingTask.destroy();
    await wide?.loadingTask.destroy();
  }

  add("leak", "Text that is hidden but can still be copied", hidden);
  if (marks.length > 0) {
    add("leak", "Redaction marks that were never applied", [
      `${marks.length} mark${marks.length === 1 ? "" : "s"} on ${onPages(marks)}. The text under them is still in the file.`,
    ]);
  }

  const ends = earlierVersions(original);
  if (ends.length > 0) {
    const now = tight(pageText.join(""));
    const lost = new Set<string>();
    let readable = 0;
    for (const end of ends.slice(-MAX_VERSIONS)) {
      const old = await textOfVersion(original.subarray(0, end));
      if (!old) continue;
      readable++;
      for (const line of old) if (tight(line).length >= 3 && !now.includes(tight(line))) lost.add(clip(line.trim()));
    }
    if (lost.size > 0) add("leak", "Earlier versions still hold text you removed or changed", [...lost].map((l) => `“${l}”`));
    else if (readable > 0) {
      add("trace", "Earlier versions", [`${readable} older save${readable === 1 ? " is" : "s are"} inside. The text in ${readable === 1 ? "it" : "them"} is the same.`]);
    }
  }

  const layers = hiddenLayers(doc);
  if (layers.pages.size > 0) {
    add("leak", "Layers that are switched off", [...layers.names.map((n) => clip(n)), `Anyone can switch them back on. They are on ${onPages(layers.pages)}.`]);
    for (const p of layers.pages) if (!redraw.has(p)) redraw.set(p, []);
  }

  const meta = readMetadata(doc);
  add(
    "trace",
    "File details",
    [
      ...info.meta.map(({ label, value }) => `${label}: ${clip(value)}`),
      ...meta.custom.map(({ key, value }) => `${key}: ${clip(value)}`),
      ...(meta.xmp ? ["A second copy of these details (XMP), which can include the editing history"] : []),
    ],
  );

  const comments: string[] = [];
  for (let p = 0; p < doc.getPageCount(); p++) {
    for (const { dict } of annotsOf(doc, p)) {
      if (["Link", "Widget", "Popup", "Redact", "FileAttachment"].includes(subtypeOf(dict))) continue;
      const author = textOf(dict.lookup(N("T")));
      const said = textOf(dict.lookup(N("Contents")));
      if (author || said) comments.push(`Page ${p + 1}${author ? `, ${clip(author, 40)}` : ""}${said ? `: “${clip(said)}”` : ""}`);
    }
  }
  add("trace", "Comments and who wrote them", comments);

  const files = info.attachments > 0 ? await readAttachments(bytes.slice()) : [];
  add("trace", "Attached files", files.map((f) => clip(f.name)));

  const photos: string[] = [];
  for (const { stream } of photosIn(doc)) {
    for (const { label, value, sensitive } of readPhotoMetadata(stream.getContents())) {
      if (sensitive) photos.push(`${label}: ${clip(value)}`);
    }
  }
  add("trace", "Details inside photos", [...new Set(photos)]);
  if (info.scripts) add("trace", "Scripts", ["The file runs JavaScript. A script can tell its sender when it is opened."]);

  const personal = new Map<PiiCategory, number[]>();
  pageText.forEach((text, p) => {
    for (const { category } of detectPii(text)) (personal.get(category) ?? personal.set(category, []).get(category)!).push(p);
  });
  add(
    "seen",
    "Personal details in the text",
    PII_CATEGORIES.flatMap(({ id, label }) => {
      const pages = personal.get(id);
      return pages ? [`${label}: ${pages.length} on ${onPages(pages)}`] : [];
    }),
  );

  return { pages: view.numPages, findings, redraw, signed: info.signatures > 0 };
}

/** The boxes of a redaction mark: its own outline, or one per line of marked text. */
function markBoxes(dict: PDFDict): number[][] {
  const numbers = (key: string) => {
    const list = dict.lookup(N(key));
    return list instanceof PDFArray ? list.asArray().map((v) => Number(v.toString())) : [];
  };
  const quads = numbers("QuadPoints");
  const boxes: number[][] = [];
  for (let i = 0; i + 7 < quads.length; i += 8) {
    const xs = [0, 2, 4, 6].map((k) => quads[i + k]);
    const ys = [1, 3, 5, 7].map((k) => quads[i + k]);
    boxes.push([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]);
  }
  const rect = numbers("Rect");
  return boxes.length > 0 ? boxes : rect.length === 4 ? [rect] : [];
}
