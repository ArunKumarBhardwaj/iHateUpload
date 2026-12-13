import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

import { createResolver, readLinks, readOutline, readProperties } from "./annotations";
import { readNotes } from "./comments";
import { FontCollector } from "./embed";
import { writeDocx } from "./docx-writer";
import { extractPage, type ImageSource } from "./extract";
import { layoutDocument, type PageInput } from "./layout";
import type { DocModel, MediaFile } from "./model";

/** editable flows like Word; exact pins each block in a text box; picture keeps each page as an image. */
export type PdfToWordMode = "editable" | "exact" | "picture";

export type ConvertOptions = {
  mode: PdfToWordMode;
  language: string;
  /** Carry the PDF's fonts in the Word file. On unless set to false. */
  embedFonts?: boolean;
};

/** The parts that need a browser. Tests swap them for stand-ins. */
export type ConvertDeps = {
  OPS: Record<string, number>;
  rasterizeImage: (page: PDFPageProxy, source: ImageSource) => Promise<MediaFile | null>;
  /** Read a page with no text layer. Returns text items in points, or null to skip. */
  readScan?: (page: PDFPageProxy, pageNo: number, onPage: (ratio: number) => void) => Promise<PageInput["items"] | null>;
  /** Picture mode: the page as a JPEG. */
  renderJpeg?: (page: PDFPageProxy) => Promise<Uint8Array>;
};

export type ConvertResult = { bytes: Uint8Array; notes: string[]; pages: number };

const SCAN_CHARS = 20;

function pagesPhrase(numbers: number[]): string {
  if (numbers.length === 1) return `Page ${numbers[0]}`;
  if (numbers.length <= 4) return `Pages ${numbers.join(", ")}`;
  return `Pages ${numbers.slice(0, 4).join(", ")} and ${numbers.length - 4} more`;
}

export async function convertPdf(
  pdf: PDFDocumentProxy,
  title: string,
  options: ConvertOptions,
  deps: ConvertDeps,
  onProgress: (ratio: number) => void,
): Promise<ConvertResult> {
  const total = pdf.numPages;
  const media: Record<string, MediaFile> = {};
  const notes: string[] = [];

  if (options.mode === "picture") {
    if (!deps.renderJpeg) throw new Error("Page images are not available here.");
    const model: DocModel = { sections: [], header: [], footer: [], notes: [] };
    for (let n = 1; n <= total; n++) {
      const page = await pdf.getPage(n);
      const { width: w, height: h } = page.getViewport({ scale: 1 });
      media[`page${n}`] = { data: await deps.renderJpeg(page), mime: "image/jpeg" };
      page.cleanup();
      model.sections.push({
        width: w,
        height: h,
        margins: { top: 0, right: 0, bottom: 0, left: 0 },
        headerDistance: 0,
        footerDistance: 0,
        // Slightly under the page so Word never pushes the paragraph mark onto a new page.
        blocks: [{ type: "image", ref: `page${n}`, width: w, height: h - 2 }],
      });
      onProgress(n / total);
    }
    return { bytes: await writeDocx(model, media, title), notes, pages: total };
  }

  const built = await buildDocument(pdf, { ...options, comments: true }, deps, onProgress);
  return { bytes: await writeDocx(built.model, built.media, title), notes: built.notes, pages: total };
}

/** What the extract and layout steps produce, before any file format is written. */
export type BuiltDocument = { model: DocModel; media: Record<string, MediaFile>; notes: string[] };

/**
 * Read every page (OCR for scans), then lay it out as flowing sections or, in
 * exact mode, as pinned pages. Shared by the Word and PowerPoint writers.
 */
export async function buildDocument(
  pdf: PDFDocumentProxy,
  options: Pick<ConvertOptions, "mode" | "embedFonts"> & { /** Carry highlights and comments over. */ comments?: boolean },
  deps: ConvertDeps,
  onProgress: (ratio: number) => void,
  pageNumbers?: number[],
): Promise<BuiltDocument> {
  const media: Record<string, MediaFile> = {};
  const notes: string[] = [];
  const wanted = pageNumbers ?? Array.from({ length: pdf.numPages }, (_, i) => i + 1);
  const total = wanted.length;
  const resolve = createResolver(pdf);
  const fonts = options.embedFonts === false ? undefined : new FontCollector();
  const inputs: PageInput[] = [];
  const scanned: number[] = [];
  const unreadable: number[] = [];
  let noteCount = 0;
  let rotatedSkipped = 0;
  let imageFailures = 0;
  for (let i = 0; i < total; i++) {
    const n = wanted[i];
    const base = i / total;
    const share = 1 / total;
    const page = await pdf.getPage(n);
    const extracted = await extractPage(page, deps.OPS, n, fonts);
    rotatedSkipped += extracted.skippedRotated;
    let input = { ...extracted.input, links: await readLinks(page, resolve) };
    if (options.comments) input.notes = await readNotes(page, () => ++noteCount);

    if (extracted.chars < SCAN_CHARS && extracted.paintedImages > 0) {
      scanned.push(n);
      const items = deps.readScan
        ? await deps.readScan(page, n, (r) => onProgress(base + share * 0.1 + share * 0.85 * r))
        : null;
      if (items) {
        input = { ...input, items, images: [] };
      } else {
        unreadable.push(n);
      }
    }

    for (const image of input.images) {
      const source = extracted.sources.get(image.ref);
      const file = source ? await deps.rasterizeImage(page, source) : null;
      if (file) media[image.ref] = file;
      else imageFailures++;
    }
    page.cleanup();
    inputs.push(input);
    onProgress(base + share * 0.95);
  }

  const model = layoutDocument(inputs, { outline: await readOutline(pdf, resolve), exact: options.mode === "exact" });
  model.properties = await readProperties(pdf);
  if (fonts) model.fonts = fonts.fonts();
  // A picture that could not be decoded would leave a hole, so drop its block.
  for (const section of model.sections) {
    section.blocks = section.blocks.filter((b) => b.type !== "image" || media[b.ref]);
  }
  for (const page of model.pages ?? []) {
    page.items = page.items.filter((it) => it.kind !== "picture" || media[(it.block as { ref: string }).ref]);
  }
  if (scanned.length && !unreadable.length) {
    notes.push(`${pagesPhrase(scanned)} had no text, so ${scanned.length === 1 ? "it was" : "they were"} read with OCR. Check the words.`);
  }
  if (unreadable.length) {
    notes.push(`${pagesPhrase(unreadable)} had no text and ${unreadable.length === 1 ? "was" : "were"} left empty.`);
  }
  const commentCount = model.comments?.length ?? 0;
  if (commentCount) notes.push(`${commentCount} comment${commentCount === 1 ? " is" : "s are"} now ${commentCount === 1 ? "a Word comment" : "Word comments"}.`);
  if (rotatedSkipped) notes.push("Some sideways text was left out.");
  if (imageFailures) notes.push(`${imageFailures} picture${imageFailures === 1 ? "" : "s"} could not be copied.`);
  return { model, media, notes };
}
