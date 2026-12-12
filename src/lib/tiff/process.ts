/** PDF pages to TIFF, drawn in pieces so large pages keep their full resolution. */
import type { PDFPageProxy } from "pdfjs-dist";
import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";
import { freeCanvas, newCanvas } from "@/lib/image-tools/effects";
import { SAFE_CANVAS } from "@/lib/pdf-image";
import { loadPdfJs } from "@/lib/pdfjs";
import { resolvePageRange, type ToolOptions } from "@/lib/tool-options";
import { encodeG4 } from "./ccitt";
import { toInk } from "./ink";
import { tiffSize, type TiffOptions } from "./settings";
import { applyPredictor, lzwTiff, tiffWriter, type Look, type TiffPageInfo } from "./write";

type ProgressFn = (ratio: number) => void;

const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

/** Rows in one compressed strip. Readers open a strip at a time, so they stay small. */
const STRIP_ROWS = 64;
/** A black and white page is held whole, one byte a pixel, while it is thresholded. */
const MAX_INK_PIXELS = 400_000_000;

/**
 * Calls `take` with the page's pixels in full-width bands, top to bottom. No
 * single canvas passes what the weakest phone can hold.
 */
async function drawBands(
  page: PDFPageProxy,
  width: number,
  height: number,
  channels: 1 | 3,
  take: (rows: Uint8Array, top: number, count: number) => void,
) {
  const viewport = page.getViewport({ scale: 1 });
  const [sx, sy] = [width / viewport.width, height / viewport.height];
  const tileWidth = Math.min(width, SAFE_CANVAS.maxEdge);
  const most = Math.min(SAFE_CANVAS.maxEdge, Math.floor(SAFE_CANVAS.maxPixels / tileWidth));
  const bandRows = Math.max(STRIP_ROWS, Math.floor(most / STRIP_ROWS) * STRIP_ROWS);
  for (let top = 0; top < height; top += bandRows) {
    const count = Math.min(bandRows, height - top);
    const band = new Uint8Array(width * count * channels);
    for (let left = 0; left < width; left += tileWidth) {
      const across = Math.min(tileWidth, width - left);
      const { canvas, ctx } = newCanvas(across, count);
      await page.render({ canvas, canvasContext: ctx, viewport, transform: [sx, 0, 0, sy, -left, -top] }).promise;
      const { data } = ctx.getImageData(0, 0, across, count);
      freeCanvas(canvas);
      for (let y = 0, i = 0; y < count; y++) {
        let o = (y * width + left) * channels;
        for (let x = 0; x < across; x++, i += 4) {
          if (channels === 3) {
            band[o++] = data[i];
            band[o++] = data[i + 1];
            band[o++] = data[i + 2];
          } else band[o++] = (data[i] * 77 + data[i + 1] * 150 + data[i + 2] * 29) >> 8;
        }
      }
    }
    take(band, top, count);
    await breathe();
  }
}

async function tiffPage(page: PDFPageProxy, look: Look, options: TiffOptions): Promise<TiffPageInfo> {
  const natural = page.getViewport({ scale: 1 });
  const { width, height, dpi } = tiffSize(natural.width, natural.height, options.size);
  try {
    if (look === "bw") {
      if (width * height > MAX_INK_PIXELS) throw new Error("This page is too large for black and white at that resolution. Pick a lower one.");
      const luma = new Uint8Array(width * height);
      await drawBands(page, width, height, 1, (rows, top) => luma.set(rows, top * width));
      const data = encodeG4(toInk(luma, width, height), width, height);
      return { width, height, look, dpi, rowsPerStrip: height, strips: [{ data, rows: height }] };
    }
    const channels = look === "gray" ? 1 : 3;
    const stride = width * channels;
    const strips: TiffPageInfo["strips"] = [];
    await drawBands(page, width, height, channels, (rows, _top, count) => {
      applyPredictor(rows, stride, channels);
      for (let y = 0; y < count; y += STRIP_ROWS) {
        strips.push({ data: lzwTiff(rows.subarray(y * stride, (y + STRIP_ROWS) * stride)), rows: Math.min(STRIP_ROWS, count - y) });
      }
    });
    return { width, height, look, dpi, rowsPerStrip: STRIP_ROWS, strips };
  } finally {
    page.cleanup();
  }
}

export async function processPdfToTiff(
  files: FileItem[],
  onProgress: ProgressFn,
  options: ToolOptions,
): Promise<ResultItem[]> {
  if (options.kind !== "pdf-tiff") throw new Error("PDF to TIFF needs its settings.");
  if (!files[0]) throw new Error("Choose a PDF to convert.");
  const { getDocument } = await loadPdfJs();
  const look = options.size === "fax" ? "bw" : options.look;
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  const skipped: string[] = [];

  for (let f = 0; f < files.length; f++) {
    const item = files[f];
    const save = (writer: ReturnType<typeof tiffWriter>, name: string, note?: string) => {
      const blob = writer.finish();
      results.push({ id: crypto.randomUUID(), name, size: blob.size, blob, originalSize: item.size, note });
    };
    let pdf;
    try {
      pdf = await getDocument({ data: new Uint8Array(await item.file.arrayBuffer()) }).promise;
    } catch (error) {
      if (files.length === 1) throw error;
      skipped.push(`${item.name} (${(error as { name?: string }).name === "PasswordException" ? "locked" : "could not be read"})`);
      continue;
    }
    try {
      let wanted: number[];
      try {
        wanted = resolvePageRange(options.range, pdf.numPages);
      } catch (error) {
        if (files.length === 1) throw error;
        skipped.push(`${item.name} (no pages in that range)`);
        continue;
      }
      let together = tiffWriter("iHateUpload");
      for (let i = 0; i < wanted.length; i++) {
        const info = await tiffPage(await pdf.getPage(wanted[i] + 1), look, options);
        if (options.output === "each") together = tiffWriter("iHateUpload");
        together.addPage(info);
        if (options.output === "each") save(together, `${bases[f]}-page-${wanted[i] + 1}.tif`, `${info.width} × ${info.height} px`);
        onProgress((f + (i + 1) / wanted.length) / files.length);
      }
      if (options.output === "one") {
        save(together, `${bases[f]}.tif`, `${wanted.length} page${wanted.length === 1 ? "" : "s"} in one file`);
      }
    } finally {
      await pdf.loadingTask.destroy();
    }
  }
  if (results.length === 0) throw new Error(`None of these PDFs could be converted (${skipped.join(", ")}).`);
  if (skipped.length) {
    const last = results[results.length - 1];
    last.note = `${last.note} · Skipped: ${skipped.join(", ")}.`;
  }
  return results;
}
