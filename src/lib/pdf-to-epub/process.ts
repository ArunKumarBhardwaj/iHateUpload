import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";
import { loadPdfJs } from "@/lib/pdfjs";
import type { ConvertDeps } from "@/lib/pdf-to-word";
import { createPageReader, type PageReader } from "@/lib/pdf-to-word/ocr";
import { canvasToJpeg, rasterizeImage, renderPageCanvas } from "@/lib/pdf-to-word/raster";
import { resolvePageRange, type ToolOptions } from "@/lib/tool-options";

import { convertPdfToEpub } from "./convert";

/** Stores ask for a cover about this tall, and no reader shows more. */
const COVER_HEIGHT = 1600;

export async function processPdfToEpub(
  files: FileItem[],
  onProgress: (ratio: number) => void,
  options: ToolOptions,
): Promise<ResultItem[]> {
  if (options.kind !== "pdf-to-epub") throw new Error("PDF to EPUB needs its options.");
  if (files.length === 0) throw new Error("Choose a PDF to convert.");
  const pdfjs = await loadPdfJs();
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];

  for (let index = 0; index < files.length; index++) {
    const item = files[index];
    const report = (ratio: number) => onProgress(Math.min(0.99, (index + ratio) / files.length));
    let pdf;
    try {
      pdf = await pdfjs.getDocument({ data: new Uint8Array(await item.file.arrayBuffer()), fontExtraProperties: true }).promise;
    } catch (error) {
      if ((error as { name?: string }).name === "PasswordException") {
        throw new Error(`${item.name} is locked. Unlock it first, then convert.`);
      }
      throw new Error(`${item.name} could not be opened as a PDF. Try Repair PDF first.`);
    }
    let reader: PageReader | null = null;
    let onPage: (ratio: number) => void = () => {};
    const deps: ConvertDeps = {
      OPS: pdfjs.OPS as unknown as Record<string, number>,
      rasterizeImage,
      renderJpeg: async (page) => {
        const canvas = await renderPageCanvas(page, COVER_HEIGHT / page.getViewport({ scale: 1 }).height);
        try {
          return await canvasToJpeg(canvas, 0.85);
        } finally {
          canvas.width = canvas.height = 0;
        }
      },
      readScan: async (page, _pageNo, progress) => {
        onPage = progress;
        reader ??= await createPageReader(options.language, (r) => onPage(r));
        const base = page.getViewport({ scale: 1 });
        const scale = Math.min(3, 3600 / Math.max(base.width, base.height));
        const canvas = await renderPageCanvas(page, scale);
        try {
          return await reader.read(canvas, scale, base.height);
        } finally {
          canvas.width = canvas.height = 0;
        }
      },
    };
    try {
      const pages = resolvePageRange(options.range, pdf.numPages).map((i) => i + 1);
      // One title cannot be right for several books, so a batch keeps each PDF's own.
      const own = files.length === 1 ? { title: options.title, author: options.author } : { author: options.author };
      const result = await convertPdfToEpub(pdf as never, bases[index], { ...own, cover: options.cover, pages }, deps, report);
      const blob = new Blob([result.bytes as BlobPart], { type: "application/epub+zip" });
      results.push({
        id: crypto.randomUUID(),
        name: `${bases[index]}.epub`,
        size: blob.size,
        blob,
        originalSize: item.size,
        note: [
          `“${result.title}”: ${result.pages} page${result.pages === 1 ? "" : "s"}, ${result.chapters} chapter${result.chapters === 1 ? "" : "s"}.`,
          ...result.notes,
        ].join(" "),
      });
    } finally {
      const open = reader as PageReader | null;
      if (open) await open.close();
      await pdf.loadingTask.destroy();
    }
    report(1);
  }
  return results;
}
