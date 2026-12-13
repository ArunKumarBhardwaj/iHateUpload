/** PDF to EPUB on the shared document engine (the one PDF to Word and PDF to HTML use). */
import type { PDFDocumentProxy } from "pdfjs-dist";

import { buildDocument, type ConvertDeps } from "@/lib/pdf-to-word";
import { allParagraphs } from "@/lib/pdf-to-html/html-writer";

import { writeEpub, type BookResult } from "./epub-writer";

export type EpubConvertOptions = {
  /** Empty takes the PDF's own title and author. */
  title?: string;
  author?: string;
  /** Use a picture of the first page as the cover. */
  cover: boolean;
  /** 1-based page numbers to convert, in order; all pages when missing. */
  pages?: number[];
};

export async function convertPdfToEpub(
  pdf: PDFDocumentProxy,
  name: string,
  options: EpubConvertOptions,
  deps: ConvertDeps,
  onProgress: (ratio: number) => void,
): Promise<BookResult & { notes: string[]; pages: number }> {
  const pages = options.pages?.length ? options.pages : Array.from({ length: pdf.numPages }, (_, i) => i + 1);
  const built = await buildDocument(pdf, { mode: "editable", embedFonts: false }, deps, (r) => onProgress(r * 0.9), pages);
  const blocks = built.model.sections.flatMap((s) => s.blocks);
  const empty = !Object.keys(built.media).length && !allParagraphs(blocks).some((p) => p.runs.some((r) => r.text.trim()));
  if (empty) throw new Error("There is no text or picture in these pages to make a book from.");
  let cover: Uint8Array | undefined;
  if (options.cover && deps.renderJpeg) {
    const page = await pdf.getPage(pages[0]);
    cover = await deps.renderJpeg(page);
    page.cleanup();
  }
  const book = writeEpub(built.model, built.media, name, {
    title: options.title,
    author: options.author,
    cover,
    id: crypto.randomUUID(),
    modified: new Date(),
  });
  onProgress(1);
  return { ...book, notes: built.notes, pages: pages.length };
}
