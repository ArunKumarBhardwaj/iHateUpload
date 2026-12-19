import { batchBaseNames } from "@/lib/batch";
import { decodePicture } from "@/lib/image-tools/decode";
import { freeCanvas } from "@/lib/image-tools/effects";
import type { FileItem, ResultItem } from "@/lib/job";
import type { ToolOptions } from "@/lib/tool-options";

import { traceToSvg } from "./trace";

/** Enough detail for a logo or drawing; more makes a heavier SVG and a longer wait, not a better one. */
const TRACE_EDGE = 1000;

export async function processImageToSvg(files: FileItem[], onProgress: (ratio: number) => void, options: ToolOptions): Promise<ResultItem[]> {
  const colours = options.kind === "trace" ? options.colours : 8;
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    const { canvas, width, height } = await decodePicture(item.file, TRACE_EDGE).catch((error: unknown) => {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be opened."}`);
    });
    let made;
    try {
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Canvas is not available in this browser.");
      made = traceToSvg(ctx.getImageData(0, 0, canvas.width, canvas.height), colours, { width, height });
    } finally {
      freeCanvas(canvas);
    }
    if (made.shapes === 0) throw new Error(`${item.name} has nothing to trace: it is blank or fully see-through.`);
    const blob = new Blob([made.svg], { type: "image/svg+xml" });
    const what = colours === "bw" ? "Black shapes on a see-through background" : `${made.colours} colour${made.colours === 1 ? "" : "s"}`;
    results.push({
      id: crypto.randomUUID(),
      name: `${bases[i]}.svg`,
      size: blob.size,
      blob,
      originalSize: item.size,
      note: `${what}, ${made.shapes} shape${made.shapes === 1 ? "" : "s"}.`,
    });
    onProgress((i + 1) / files.length);
    // Let the page paint between pictures: tracing runs on this thread.
    await new Promise((resolve) => setTimeout(resolve));
  }
  return results;
}
