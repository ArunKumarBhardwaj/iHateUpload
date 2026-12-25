import { batchBaseNames } from "@/lib/batch";
import { cropPixels } from "@/lib/crop-box";
import type { FileItem, ResultItem } from "@/lib/job";
import type { RatioBox } from "@/lib/tool-options";

import { editGif, resizedTo, type Flip, type GifEdit, type Turn } from "./edit";
import { gifPictures, gifSize } from "./decode";

const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));
type Progress = (ratio: number) => void;

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** Runs one edit on every GIF added. `plan` picks the edit from the GIF's size. */
async function eachGif(
  files: FileItem[],
  onProgress: Progress,
  suffix: string,
  plan: (size: { width: number; height: number }) => GifEdit,
): Promise<ResultItem[]> {
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    const bytes = new Uint8Array(await item.file.arrayBuffer());
    let made;
    try {
      made = await editGif(bytes, plan(gifSize(bytes)), (r) => onProgress((i + r) / files.length), breathe);
    } catch (error) {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be read"}.`);
    }
    let total = 0;
    for (const p of gifPictures(made.bytes)) total += p.delayMs;
    const blob = new Blob([made.bytes], { type: "image/gif" });
    results.push({
      id: crypto.randomUUID(),
      name: `${bases[i]}${suffix}.gif`,
      size: blob.size,
      blob,
      originalSize: item.size,
      note: `${made.framesOut} frame${made.framesOut === 1 ? "" : "s"}, ${made.width} × ${made.height}, ${seconds(total)}.`,
    });
  }
  onProgress(1);
  return results;
}

/** `percent` 0 means an exact `width` in pixels. */
export const processResizeGif = (files: FileItem[], onProgress: Progress, o: { percent: number; width: number }) =>
  eachGif(files, onProgress, "-resized", (size) => ({
    kind: "resize",
    ...resizedTo(size, o.percent > 0 ? (size.width * o.percent) / 100 : o.width),
  }));

export const processGifSpeed = (files: FileItem[], onProgress: Progress, o: { speed: number }) =>
  eachGif(files, onProgress, o.speed > 1 ? "-faster" : "-slower", () => ({ kind: "speed", speed: o.speed }));

export const processReverseGif = (files: FileItem[], onProgress: Progress, o: { boomerang: boolean }) =>
  eachGif(files, onProgress, o.boomerang ? "-boomerang" : "-reversed", () => ({ kind: "reverse", boomerang: o.boomerang }));

/** The box is a share of the picture, so one box fits GIFs of any size. */
export const processCropGif = (files: FileItem[], onProgress: Progress, o: { box: RatioBox }) =>
  eachGif(files, onProgress, "-cropped", (size) => ({ kind: "crop", ...cropPixels(size, o.box) }));

export const processRotateGif = (files: FileItem[], onProgress: Progress, o: { degrees: Turn; flip: Flip }) =>
  eachGif(files, onProgress, o.degrees === 0 ? "-flipped" : "-rotated", () => ({ kind: "turn", degrees: o.degrees, flip: o.flip }));

const MAX_FRAMES = 1000;

/** Every frame as it is shown, as a PNG that keeps see-through pixels. */
export async function processSplitGif(files: FileItem[], onProgress: Progress): Promise<ResultItem[]> {
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    const bytes = new Uint8Array(await item.file.arrayBuffer());
    let n = 0;
    let at = 0;
    try {
      const { width, height } = gifSize(bytes);
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext("2d")!;
      for (const p of gifPictures(bytes)) {
        if (++n > MAX_FRAMES) throw new Error(`has more than ${MAX_FRAMES} frames`);
        ctx.putImageData(new ImageData(p.rgba, width, height), 0, 0);
        const blob = await canvas.convertToBlob({ type: "image/png" });
        results.push({
          id: crypto.randomUUID(),
          name: `${bases[i]}-${String(n).padStart(3, "0")}.png`,
          size: blob.size,
          blob,
          originalSize: 0,
          note: `Frame ${n}, at ${(at / 1000).toFixed(2)} s, shown for ${p.delayMs} ms.`,
        });
        at += p.delayMs;
        onProgress((i + Math.min(0.99, p.read)) / files.length);
        await breathe();
      }
      if (n === 0) throw new Error("has no pictures in it, or it is damaged");
    } catch (error) {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be read"}.`);
    }
  }
  onProgress(1);
  return results;
}
