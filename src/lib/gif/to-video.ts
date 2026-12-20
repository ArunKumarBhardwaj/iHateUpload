import { BufferTarget, CanvasSource, canEncodeVideo, Mp4OutputFormat, Output, Quality } from "mediabunny";

import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";

import { gifPictures, gifSize } from "./decode";
import { videoSize } from "./video-size";

type Progress = (ratio: number) => void;

/** One GIF as an H.264 MP4, each frame held for exactly its own delay. */
async function gifToMp4(bytes: Uint8Array, onProgress: Progress): Promise<{ blob: Blob; frames: number; seconds: number; width: number; height: number }> {
  const gif = gifSize(bytes);
  const size = videoSize(gif.width, gif.height);
  if (!(await canEncodeVideo("avc", size))) throw new Error("cannot be made into MP4 by this browser. Try Chrome, Edge or Safari");

  const frame = document.createElement("canvas");
  frame.width = gif.width;
  frame.height = gif.height;
  const frameCtx = frame.getContext("2d")!;
  const canvas = document.createElement("canvas");
  canvas.width = size.width;
  canvas.height = size.height;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  // Blown-up pixel art stays crisp; scaled-down GIFs are smoothed.
  ctx.imageSmoothingEnabled = !size.sharp;
  ctx.imageSmoothingQuality = "high";

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const source = new CanvasSource(canvas, { codec: "avc", quality: new Quality("high") });
  output.addVideoTrack(source);
  await output.start();
  let at = 0;
  let frames = 0;
  try {
    for (const picture of gifPictures(bytes)) {
      frameCtx.putImageData(new ImageData(picture.rgba, gif.width, gif.height), 0, 0);
      // MP4 has no see-through pixels; white is what most pages show behind a GIF.
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, size.width, size.height);
      ctx.drawImage(frame, 0, 0, size.width, size.height);
      const seconds = picture.delayMs / 1000;
      await source.add(at, seconds);
      at += seconds;
      frames++;
      onProgress(Math.min(0.99, picture.read));
    }
    if (frames === 0) throw new Error("has no pictures in it, or it is damaged");
    source.close();
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  } finally {
    frame.width = frame.height = canvas.width = canvas.height = 0;
  }
  return { blob: new Blob([target.buffer!], { type: "video/mp4" }), frames, seconds: at, width: size.width, height: size.height };
}

export async function processGifToMp4(files: FileItem[], onProgress: Progress): Promise<ResultItem[]> {
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    let made;
    try {
      made = await gifToMp4(new Uint8Array(await item.file.arrayBuffer()), (r) => onProgress((i + r) / files.length));
    } catch (error) {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be read"}.`);
    }
    const plural = made.frames === 1 ? "" : "s";
    results.push({
      id: crypto.randomUUID(),
      name: `${bases[i]}.mp4`,
      size: made.blob.size,
      blob: made.blob,
      originalSize: item.size,
      note: `${made.frames} frame${plural}, ${made.seconds.toFixed(1)} seconds, ${made.width}×${made.height}.`,
    });
  }
  onProgress(1);
  return results;
}
