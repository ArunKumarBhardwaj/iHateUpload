import { decodePicture } from "@/lib/image-tools/decode";
import { freeCanvas } from "@/lib/image-tools/effects";
import type { FileItem, ResultItem } from "@/lib/job";

import { qrReport, readQr } from "./read";

/** jsQR is quick on a phone-sized picture; a small code in a big photo needs the larger look. */
const SIZES = [1200, 2400];

async function qrIn(file: File): Promise<string | null> {
  for (const size of SIZES) {
    const { canvas } = await decodePicture(file, size);
    try {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Canvas is not available in this browser.");
      const text = readQr(ctx.getImageData(0, 0, canvas.width, canvas.height));
      if (text !== null) return text;
      if (Math.max(canvas.width, canvas.height) < size) return null;
    } finally {
      freeCanvas(canvas);
    }
  }
  return null;
}

export async function processReadQr(files: FileItem[], onProgress: (ratio: number) => void): Promise<ResultItem[]> {
  const found: { name: string; text: string | null }[] = [];
  for (const [i, item] of files.entries()) {
    try {
      found.push({ name: item.name, text: await qrIn(item.file) });
    } catch (error) {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be opened."}`);
    }
    onProgress((i + 1) / files.length);
  }
  const report = qrReport(found);
  const blob = new Blob([report], { type: "text/plain" });
  return [
    {
      id: crypto.randomUUID(),
      name: files.length === 1 ? `${files[0].name.replace(/\.[^.]+$/, "")}-qr.txt` : "qr-codes.txt",
      size: blob.size,
      blob,
      originalSize: files.reduce((sum, f) => sum + f.size, 0),
      previewText: report,
      note: found.some((f) => f.text === null) ? `${found.filter((f) => f.text === null).length} of ${found.length} had no code that could be read.` : undefined,
    },
  ];
}
