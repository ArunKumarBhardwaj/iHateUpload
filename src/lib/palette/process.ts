import { batchBaseNames } from "@/lib/batch";
import { decodePicture } from "@/lib/image-tools/decode";
import { freeCanvas, newCanvas } from "@/lib/image-tools/effects";
import type { FileItem, ResultItem } from "@/lib/job";
import type { ToolOptions } from "@/lib/tool-options";

import { labelColour, paletteOf, paletteReport, type Swatch } from "./palette";

/** Big enough that edges between colours are a thin line, not a blend; paletteOf samples it. */
const LOOK = 1000;
const CHIP = { w: 180, h: 240 };

async function swatchPng(swatches: Swatch[]): Promise<Blob> {
  const { canvas, ctx } = newCanvas(CHIP.w * swatches.length, CHIP.h);
  try {
    swatches.forEach((s, i) => {
      ctx.fillStyle = s.hex;
      ctx.fillRect(i * CHIP.w, 0, CHIP.w, CHIP.h);
      ctx.fillStyle = labelColour(s.rgb);
      ctx.font = "600 22px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(s.hex.toUpperCase(), i * CHIP.w + CHIP.w / 2, CHIP.h - 44);
      ctx.font = "16px system-ui, sans-serif";
      ctx.fillText(`${Math.round(s.share * 100)}%`, i * CHIP.w + CHIP.w / 2, CHIP.h - 20);
    });
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The swatch picture could not be made."))), "image/png"),
    );
  } finally {
    freeCanvas(canvas);
  }
}

export async function processPalette(
  files: FileItem[],
  onProgress: (ratio: number) => void,
  options: ToolOptions,
): Promise<ResultItem[]> {
  const count = options.kind === "palette" ? options.count : 6;
  const bases = batchBaseNames(files.map((f) => f.name));
  const reports: string[] = [];
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    let swatches: Swatch[];
    const { canvas } = await decodePicture(item.file, LOOK).catch((error: unknown) => {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be opened."}`);
    });
    try {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Canvas is not available in this browser.");
      swatches = paletteOf(ctx.getImageData(0, 0, canvas.width, canvas.height), count);
    } finally {
      freeCanvas(canvas);
    }
    if (swatches.length === 0) throw new Error(`${item.name} is fully see-through, so it has no colours to pick.`);
    reports.push(paletteReport(item.name, swatches));
    const png = await swatchPng(swatches);
    results.push({ id: crypto.randomUUID(), name: `${bases[i]}-palette.png`, size: png.size, blob: png, originalSize: item.size });
    onProgress((i + 1) / files.length);
  }
  const text = reports.join("\n");
  const blob = new Blob([text], { type: "text/plain" });
  const name = files.length === 1 ? `${bases[0]}-palette.txt` : "palettes.txt";
  return [
    { id: crypto.randomUUID(), name, size: blob.size, blob, originalSize: 0, previewText: text },
    ...results,
  ];
}
