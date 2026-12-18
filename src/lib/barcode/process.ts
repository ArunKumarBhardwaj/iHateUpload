import { prepareZXingModule } from "zxing-wasm/reader";

import { decodePicture } from "@/lib/image-tools/decode";
import { freeCanvas } from "@/lib/image-tools/effects";
import type { FileItem, ResultItem } from "@/lib/job";
import { ZXING_DIR } from "@/lib/wasm-assets";

import { barcodeReport, readCodes, type Code } from "./read";

// Our own copy of the engine, never a CDN: the picture and the page stay on this origin.
prepareZXingModule({
  overrides: { locateFile: (path: string, prefix: string) => (path.endsWith(".wasm") ? `${ZXING_DIR}/${path}` : prefix + path) },
});

/** Big enough for a small code in a phone photo; zxing scales down itself where that helps. */
const MAX_EDGE = 3000;

async function codesIn(file: File): Promise<Code[]> {
  const { canvas } = await decodePicture(file, MAX_EDGE);
  try {
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas is not available in this browser.");
    return await readCodes(ctx.getImageData(0, 0, canvas.width, canvas.height));
  } finally {
    freeCanvas(canvas);
  }
}

export async function processReadBarcode(files: FileItem[], onProgress: (ratio: number) => void): Promise<ResultItem[]> {
  const found: { name: string; codes: Code[] }[] = [];
  for (const [i, item] of files.entries()) {
    try {
      found.push({ name: item.name, codes: await codesIn(item.file) });
    } catch (error) {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be opened."}`);
    }
    onProgress((i + 1) / files.length);
  }
  const report = barcodeReport(found);
  const blob = new Blob([report], { type: "text/plain" });
  const missed = found.filter((f) => f.codes.length === 0).length;
  return [
    {
      id: crypto.randomUUID(),
      name: files.length === 1 ? `${files[0].name.replace(/\.[^.]+$/, "")}-barcodes.txt` : "barcodes.txt",
      size: blob.size,
      blob,
      originalSize: files.reduce((sum, f) => sum + f.size, 0),
      previewText: report,
      note: missed > 0 ? `${missed} of ${found.length} had no code that could be read.` : undefined,
    },
  ];
}
