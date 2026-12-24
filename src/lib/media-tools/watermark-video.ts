/** Watermark Video: the same text stamp as Watermark Images, laid over every frame. */
import { Quality, type VideoSample } from "mediabunny";

import { batchBaseNames } from "@/lib/batch";
import { stampSheet } from "@/lib/image-tools/effects";
import type { ImageToolOptions } from "@/lib/image-tools/settings";
import type { FileItem, ResultItem } from "@/lib/job";

import { convert, openMedia, videoTarget } from "./engine";

export type VideoWatermark = Extract<ImageToolOptions, { kind: "image-watermark" }>;

/** Draws each frame, then the stamp, drawn once and reused. */
function painter(o: VideoWatermark) {
  let canvas: OffscreenCanvas | null = null;
  let ctx: OffscreenCanvasRenderingContext2D | null = null;
  let sheet: HTMLCanvasElement | null = null;
  return (sample: VideoSample) => {
    const w = sample.displayWidth;
    const h = sample.displayHeight;
    if (!canvas || canvas.width !== w || canvas.height !== h) {
      canvas = new OffscreenCanvas(w, h);
      ctx = canvas.getContext("2d")!;
      sheet = stampSheet(w, h, o);
    }
    sample.draw(ctx!, 0, 0, w, h);
    ctx!.drawImage(sheet!, 0, 0);
    return canvas;
  };
}

export async function processWatermarkVideo(
  files: FileItem[],
  onProgress: (ratio: number) => void,
  o: VideoWatermark,
): Promise<ResultItem[]> {
  if (!o.text.trim()) throw new Error("Type the text to stamp on the video.");
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    const m = await openMedia(item.file, "video").catch((error: unknown) => {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be read"}.`);
    });
    try {
      const size = { width: await m.video!.getDisplayWidth(), height: await m.video!.getDisplayHeight() };
      const to = await videoTarget("mp4", size);
      const made = await convert(
        m,
        {
          format: to.format,
          video: {
            ...to.fit,
            codec: to.video,
            quality: new Quality("high"),
            forceTranscode: true,
            // A phone video stored sideways is turned first, so the stamp sits where it is seen.
            allowTransformationMetadata: false,
            process: painter(o),
          },
          audio: { codec: to.audio },
        },
        (r) => onProgress((i + r) / files.length),
      ).catch((error: unknown) => {
        throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be saved"}.`);
      });
      results.push({
        id: crypto.randomUUID(),
        name: `${bases[i]}-watermarked${made.ext}`,
        size: made.blob.size,
        blob: made.blob,
        originalSize: item.size,
        note: made.soundLost ? "The sound could not be kept in this browser." : undefined,
      });
    } finally {
      m.input.dispose();
    }
  }
  return results;
}
