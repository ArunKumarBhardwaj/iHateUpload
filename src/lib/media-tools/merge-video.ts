/** Joins videos end to end into one MP4. Every clip is decoded and encoded again, so any mix works. */
import {
  AudioSample,
  AudioSampleSink,
  AudioSampleSource,
  BufferTarget,
  Mp4OutputFormat,
  Output,
  Quality,
  VideoSampleSink,
  VideoSampleSource,
  canEncodeAudio,
  canEncodeVideo,
} from "mediabunny";

import type { FileItem, ResultItem } from "@/lib/job";

import { openMedia, type Opened, type Progress } from "./engine";
import { clipStarts, mergeFrame } from "./merge-plan";
import { formatTime } from "./settings";

const RATE = 48000;
const CHANNELS = 2;

/** Silence to fill a clip with no sound, one second at a time. */
async function addSilence(voice: AudioSampleSource, from: number, seconds: number) {
  let done = 0;
  while (seconds - done > 1e-4) {
    const part = Math.min(1, seconds - done);
    const frames = Math.round(part * RATE);
    if (frames === 0) break;
    const sample = new AudioSample({
      data: new Float32Array(frames * CHANNELS),
      format: "f32-planar",
      numberOfChannels: CHANNELS,
      sampleRate: RATE,
      timestamp: from + done,
    });
    await voice.add(sample);
    sample.close();
    done += frames / RATE;
  }
}

export async function processMergeVideos(files: FileItem[], onProgress: Progress): Promise<ResultItem[]> {
  if (files.length < 2) throw new Error("Add at least two videos to merge.");
  const clips: { item: FileItem; m: Opened }[] = [];
  try {
    for (const item of files) {
      try {
        const m = await openMedia(item.file, "video");
        clips.push({ item, m });
        if (!(await m.video!.canDecode())) throw new Error("uses a video type this browser cannot open. Try Chrome, Edge or Safari");
      } catch (error) {
        throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be read"}.`);
      }
    }
    return await join(clips, files, onProgress);
  } finally {
    for (const { m } of clips) m.input.dispose();
  }
}

async function join(clips: { item: FileItem; m: Opened }[], files: FileItem[], onProgress: Progress): Promise<ResultItem[]> {
  const first = clips[0].m.video!;
  const frame = mergeFrame({ width: await first.getDisplayWidth(), height: await first.getDisplayHeight() });
  if (!(await canEncodeVideo("avc", frame))) throw new Error("This browser cannot make MP4 video. Try Chrome, Edge or Safari.");
  // Firefox and some Linux builds have no AAC encoder; Opus also plays inside MP4.
  const soundCodec = (await canEncodeAudio("aac")) ? "aac" : (await canEncodeAudio("opus")) ? "opus" : null;

  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const pictures = new VideoSampleSource({
    codec: "avc",
    quality: new Quality("high"),
    // Later clips of another shape are fitted inside the first one's frame, with black bars.
    sizeChangeBehavior: "contain",
    transform: { width: frame.width, height: frame.height, force: true },
  });
  output.addVideoTrack(pictures);
  const voice = soundCodec
    ? new AudioSampleSource({ codec: soundCodec, quality: new Quality("high"), transform: { numberOfChannels: CHANNELS, sampleRate: RATE } })
    : null;
  if (voice) output.addAudioTrack(voice);
  await output.start();

  const lengths = await Promise.all(clips.map(async ({ m }) => (await m.video!.computeDuration()) - (await m.video!.getFirstTimestamp())));
  const starts = clipStarts(lengths);
  const total = starts[starts.length - 1] + lengths[lengths.length - 1];
  const silent: string[] = [];
  try {
    for (const [i, { item, m }] of clips.entries()) {
      const at = starts[i];
      const video = m.video!;
      const zero = await video.getFirstTimestamp();
      const length = lengths[i];
      const picturesDone = (async () => {
        let last = -1;
        for await (const sample of new VideoSampleSink(video).samples()) {
          try {
            const t = sample.timestamp - zero;
            onProgress(Math.min(0.99, (at + Math.max(0, t)) / (total || 1)));
            // Faster than 60 pictures a second only makes the file bigger.
            if (t >= 0 && (last < 0 || t - last >= 1 / 61)) {
              last = t;
              sample.setTimestamp(at + t);
              await pictures.add(sample);
            }
          } finally {
            sample.close();
          }
        }
      })();
      const soundDone = (async () => {
        if (!voice) return;
        let heard = 0;
        if (m.audio && (await m.audio.canDecode())) {
          for await (const sample of new AudioSampleSink(m.audio).samples()) {
            try {
              const t = sample.timestamp - zero;
              // Sound before the first picture or after the last one is left out.
              if (t >= 0 && t < length) {
                sample.setTimestamp(at + t);
                await voice.add(sample);
                heard = Math.max(heard, t + sample.duration);
              }
            } finally {
              sample.close();
            }
          }
        } else silent.push(item.name);
        if (heard < length) await addSilence(voice, at + heard, length - heard);
      })();
      await Promise.all([picturesDone, soundDone]);
    }
    pictures.close();
    voice?.close();
    await output.finalize();
  } catch (error) {
    await output.cancel().catch(() => {});
    throw new Error(error instanceof Error && /^This browser/.test(error.message) ? error.message : "The videos could not be joined in this browser. Try Chrome, Edge or Safari.");
  }
  onProgress(1);

  const blob = new Blob([target.buffer!], { type: "video/mp4" });
  const note = [
    `${clips.length} videos, ${formatTime(total)} in all, at ${frame.width} × ${frame.height}.`,
    !voice ? "The sound could not be kept in this browser." : "",
    voice && silent.length ? `No sound in ${silent.join(", ")}, so that part is silent.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  return [{ id: crypto.randomUUID(), name: "merged.mp4", size: blob.size, blob, originalSize: files.reduce((s, f) => s + f.size, 0), note }];
}
