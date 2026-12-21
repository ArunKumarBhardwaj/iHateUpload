/** Add Subtitles to Video: each cue is drawn into the frames it covers, so it shows in every player. */
import { Quality, type VideoSample } from "mediabunny";

import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";
import { convert, openMedia, videoTarget, type Opened } from "@/lib/media-tools/engine";

import { fitToVideo, linesAt, metrics, placeLines, subtitleText, type BurnStyle } from "./burn";
import { readCues, type Cue } from "./subtitles";

const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", Arial, sans-serif';
const isSubtitle = (name: string) => /\.(srt|vtt)$/i.test(name);

/** Draws the frame, then its lines. One canvas is reused; the encoder copies it before the next frame. */
function painter(cues: Cue[], style: BurnStyle) {
  let canvas: OffscreenCanvas | null = null;
  let ctx: OffscreenCanvasRenderingContext2D | null = null;
  let lastKey = "";
  let layout: ReturnType<typeof placeLines> | null = null;
  return (sample: VideoSample) => {
    const w = sample.displayWidth;
    const h = sample.displayHeight;
    if (!canvas || canvas.width !== w || canvas.height !== h) {
      canvas = new OffscreenCanvas(w, h);
      ctx = canvas.getContext("2d")!;
      lastKey = "";
    }
    const c = ctx!;
    sample.draw(c, 0, 0, w, h);
    const lines = linesAt(cues, sample.timestamp * 1000);
    if (lines.length === 0) return canvas;
    const key = lines.join("\n");
    if (key !== lastKey || !layout) {
      c.font = `600 ${metrics(w, h, style).font}px ${FONT}`;
      layout = placeLines(lines, w, h, style, (t) => c.measureText(t).width);
      lastKey = key;
    }
    const m = layout;
    c.font = `600 ${m.font}px ${FONT}`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    if (style.look === "box") {
      c.fillStyle = "rgba(0, 0, 0, 0.75)";
      for (const [i, row] of m.rows.entries()) {
        const width = c.measureText(row.text).width + m.pad * 2;
        c.fillRect(Math.round(row.x - width / 2), m.top + i * m.lineHeight, Math.round(width), m.lineHeight);
      }
    } else {
      c.lineJoin = "round";
      c.lineWidth = Math.max(2, m.font * 0.09);
      c.strokeStyle = "rgba(0, 0, 0, 0.9)";
      for (const row of m.rows) c.strokeText(row.text, row.x, row.y);
    }
    c.fillStyle = "#fff";
    for (const row of m.rows) c.fillText(row.text, row.x, row.y);
    return canvas;
  };
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export async function processAddSubtitles(
  files: FileItem[],
  onProgress: (ratio: number) => void,
  style: BurnStyle,
): Promise<ResultItem[]> {
  const subs = files.filter((f) => isSubtitle(f.name));
  const videos = files.filter((f) => !isSubtitle(f.name));
  if (subs.length !== 1 || videos.length !== 1) throw new Error("Add one video and one SRT or VTT subtitle file.");
  const [subItem] = subs;
  const [videoItem] = videos;

  let cues: Cue[];
  try {
    cues = readCues(subtitleText(new Uint8Array(await subItem.file.arrayBuffer())));
  } catch (error) {
    throw new Error(`${subItem.name} ${error instanceof Error ? error.message : "could not be read."}`);
  }

  let m: Opened;
  try {
    m = await openMedia(videoItem.file, "video");
  } catch (error) {
    throw new Error(`${videoItem.name} ${error instanceof Error ? error.message : "could not be read"}.`);
  }
  try {
    const { shown, late } = fitToVideo(cues, m.duration);
    if (shown.length === 0) {
      throw new Error(
        `${subItem.name} has no subtitles inside the video's ${clock(m.duration)}. Check that it belongs to ${videoItem.name}.`,
      );
    }
    const size = { width: await m.video!.getDisplayWidth(), height: await m.video!.getDisplayHeight() };
    const made = await (async () => {
      const to = await videoTarget("mp4", size);
      return convert(
        m,
        {
          format: to.format,
          video: {
            ...to.fit,
            codec: to.video,
            quality: new Quality("high"),
            forceTranscode: true,
            // Phone videos are often stored sideways with a turn in their header; the text has to be drawn upright.
            allowTransformationMetadata: false,
            process: painter(shown, style),
          },
          audio: { codec: to.audio },
        },
        onProgress,
      );
    })().catch((error: unknown) => {
      throw new Error(`${videoItem.name} ${error instanceof Error ? error.message : "could not be saved"}.`);
    });

    let note = `${shown.length.toLocaleString("en-US")} subtitle${shown.length === 1 ? "" : "s"} added.`;
    if (late === 1) note += " 1 starts after the video ends and was left out.";
    else if (late > 1) note += ` ${late.toLocaleString("en-US")} start after the video ends and were left out.`;
    if (made.soundLost) note += " The sound could not be kept in this browser.";
    const [base] = batchBaseNames([videoItem.name]);
    return [
      {
        id: crypto.randomUUID(),
        name: `${base}-subtitled${made.ext}`,
        size: made.blob.size,
        blob: made.blob,
        originalSize: videoItem.size,
        note,
      },
    ];
  } finally {
    m.input.dispose();
  }
}
