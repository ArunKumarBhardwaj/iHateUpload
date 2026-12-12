/** Makes the copy that is safe to share: same pages, without what `checkPrivacy` found travelling along. */
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, PDFStream, PDFString, type PDFObject } from "@cantoo/pdf-lib";
import type { PDFDocumentProxy } from "pdfjs-dist";

import { cleanPhoto } from "@/lib/image-tools/photo-metadata";
import { flattenAndStrip } from "@/lib/page-tools/flatten";
import { loadPdfJs } from "@/lib/pdfjs";
import { annotsOf, photosIn, subtypeOf, type Area } from "./check";
import { drawPage, type MakeSurface } from "./draw";

const N = PDFName.of;
/** 200 dots per inch: small print stays sharp on paper. */
const PRINT = 200 / 72;

/** Comments that show nothing but an icon go; drawn marks stay, without the name and the note behind them. */
const NOTES = new Set(["Text", "Popup", "FileAttachment", "Redact", "Sound", "Movie"]);
const NOTE_KEYS = ["T", "RC", "Popup", "IRT", "Subj", "NM", "M", "CreationDate", "State", "StateModel"];
/** Details that can sit on any object: a thumbnail, for one, shows the page as it was before it was redacted. */
const TRACE_KEYS = ["Metadata", "PieceInfo", "LastModified", "Thumb", "AF", "AA"];

function* refsIn(object: PDFObject | undefined): Generator<PDFRef> {
  if (object instanceof PDFRef) yield object;
  else if (object instanceof PDFArray) for (const item of object.asArray()) yield* refsIn(item);
  else if (object instanceof PDFDict) for (const [, value] of object.entries()) yield* refsIn(value);
  else if (object instanceof PDFStream) yield* refsIn(object.dict);
}

/** pdf-lib saves every object it knows, used or not, so removed things must be dropped for real. */
function dropUnused(doc: PDFDocument) {
  const { context } = doc;
  const used = new Set<PDFRef>();
  const queue = [...refsIn(context.trailerInfo.Root), ...refsIn(context.trailerInfo.Info)];
  while (queue.length) {
    const ref = queue.pop()!;
    if (used.has(ref)) continue;
    used.add(ref);
    queue.push(...refsIn(context.lookup(ref)));
  }
  for (const [ref] of context.enumerateIndirectObjects()) if (!used.has(ref)) context.delete(ref);
}

function forEachDict(doc: PDFDocument, run: (dict: PDFDict) => void) {
  const visit = (object: PDFObject | undefined) => {
    if (object instanceof PDFArray) for (const item of object.asArray()) visit(item);
    else if (object instanceof PDFStream) visit(object.dict);
    else if (object instanceof PDFDict) {
      run(object);
      for (const [, value] of object.entries()) visit(value);
    }
  };
  for (const [, object] of doc.context.enumerateIndirectObjects()) visit(object);
}

/** Takes form fields off the form when the page they sat on has become a picture. */
function dropFields(doc: PDFDocument, gone: Set<PDFObject>) {
  const form = doc.catalog.lookup(N("AcroForm"));
  if (!(form instanceof PDFDict)) return;
  const prune = (holder: PDFDict, key: string): boolean => {
    const kids = holder.lookup(N(key));
    if (!(kids instanceof PDFArray)) return true;
    const keep = kids.asArray().filter((raw) => {
      if (gone.has(raw)) return false;
      const kid = doc.context.lookup(raw);
      return !(kid instanceof PDFDict) || !kid.has(N("Kids")) || prune(kid, "Kids");
    });
    if (keep.length !== kids.size()) holder.set(N(key), doc.context.obj(keep));
    return keep.length > 0;
  };
  if (!prune(form, "Fields")) doc.catalog.delete(N("AcroForm"));
}

async function redrawPages(doc: PDFDocument, view: PDFDocumentProxy, pages: Map<number, Area[]>, make: MakeSurface, step: () => void) {
  const gone = new Set<PDFObject>();
  for (const [index, areas] of pages) {
    const { surface, natural } = await drawPage(await view.getPage(index + 1), PRINT, make);
    const { width, height } = surface.canvas;
    surface.ctx.fillStyle = "#000000";
    for (const a of areas) surface.ctx.fillRect(a.x * width, a.y * height, a.w * width, a.h * height);
    const image = await doc.embedJpg(await surface.jpeg());
    surface.free();

    for (const { raw } of annotsOf(doc, index)) gone.add(raw);
    const page = doc.getPage(index);
    for (const key of page.node.keys()) if (!["/Type", "/Parent"].includes(key.toString())) page.node.delete(key);
    // The picture is already the right way up, so the page must not be turned again.
    const box = [0, 0, natural.width, natural.height];
    page.node.set(N("MediaBox"), doc.context.obj(box));
    page.node.set(N("CropBox"), doc.context.obj(box));
    page.node.set(N("Rotate"), doc.context.obj(0));
    page.node.set(N("Resources"), doc.context.obj({ XObject: { Page: image.ref } }));
    const paint = doc.context.stream(`q ${natural.width} 0 0 ${natural.height} 0 0 cm /Page Do Q`);
    page.node.set(N("Contents"), doc.context.register(paint));
    step();
  }
  dropFields(doc, gone);
  // The reading order for screen readers can repeat a page's words.
  doc.catalog.delete(N("StructTreeRoot"));
  doc.catalog.delete(N("MarkInfo"));
}

export async function cleanCopy(
  bytes: Uint8Array,
  redraw: Map<number, Area[]>,
  make: MakeSurface,
  onProgress: (ratio: number) => void = () => {},
): Promise<Uint8Array> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });

  if (redraw.size > 0) {
    const { getDocument } = await loadPdfJs();
    const view = await getDocument({ data: bytes.slice(), verbosity: 0 }).promise;
    let done = 0;
    try {
      await redrawPages(doc, view, redraw, make, () => onProgress(++done / redraw.size));
    } finally {
      await view.loadingTask.destroy();
    }
    await doc.flush();
  }

  flattenAndStrip(
    doc,
    { annotations: false, forms: false, metadata: true, javascript: true, attachments: true },
    { flattenForm: false },
  );
  for (let p = 0; p < doc.getPageCount(); p++) {
    const annots = annotsOf(doc, p);
    if (annots.length === 0) continue;
    const keep = annots.filter(({ dict }) => !NOTES.has(subtypeOf(dict)));
    for (const { dict } of keep) {
      const kind = subtypeOf(dict);
      if (kind === "Widget") continue;
      for (const key of NOTE_KEYS) dict.delete(N(key));
      // A text box shows its words on the page, and a link's are for screen readers.
      if (kind !== "FreeText" && kind !== "Link") dict.delete(N("Contents"));
    }
    doc.getPage(p).node.set(N("Annots"), doc.context.obj(keep.map(({ raw }) => raw)));
  }
  forEachDict(doc, (dict) => {
    for (const key of TRACE_KEYS) dict.delete(N(key));
    if (dict.has(N("JS"))) dict.set(N("JS"), PDFString.of(""));
  });
  for (const { ref, stream } of photosIn(doc)) {
    const cleaned = cleanPhoto(stream.getContents());
    if (!cleaned || cleaned.removed === 0) continue;
    stream.dict.delete(N("Length"));
    doc.context.assign(ref, PDFRawStream.of(stream.dict, cleaned.bytes));
  }
  doc.context.trailerInfo.ID = undefined;
  dropUnused(doc);
  return doc.save({ useObjectStreams: true, updateFieldAppearances: false });
}
