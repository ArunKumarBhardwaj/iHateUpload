/** Runs the video and audio tools. Files are read in pieces, never loaded whole. */
import {
  AudioSample,
  AudioSampleSource,
  BufferTarget,
  CanvasSink,
  Output,
  Quality,
  VideoSampleSink,
  VideoSampleSource,
  canEncodeAudio,
} from "mediabunny";

import { batchBaseNames } from "@/lib/batch";
import { gifWriter } from "@/lib/image-tools/gif";
import type { FileItem, ResultItem } from "@/lib/job";
import type { ToolOptions } from "@/lib/tool-options";
import { peakOf, removeSilence, resample, stretch, type Stream } from "./dsp";
import {
  convert,
  counted,
  decode,
  decodeBackwards,
  encodeSound,
  openMedia,
  sameFormat,
  songTags,
  soundRange,
  videoTarget,
  withFades,
  withMedia,
  type Opened,
  type Progress,
  type Sound,
  type SoundPart,
} from "./engine";
import {
  MAX_FRAMES,
  MAX_GIF_SECONDS,
  cropRect,
  formatTime,
  frameTimes,
  isMediaToolOptions,
  shrinkTo,
  targetBitrate,
  type MediaToolOptions,
  type Range,
} from "./settings";

type Made = { blob: Blob; ext: string; note?: string };

function result(item: FileItem, name: string, { blob, note }: Omit<Made, "ext">): ResultItem {
  return { id: crypto.randomUUID(), name, size: blob.size, blob, originalSize: item.size, note };
}

const reason = (error: unknown) => {
  const text = error instanceof Error ? error.message : "";
  // Our own messages read as "<file name> …"; anything else is a decoder's internals.
  if (/^(is|has|uses|cannot|would) /.test(text)) return text;
  return typeof AudioDecoder === "undefined"
    ? "cannot be worked on, because this browser is too old for video and sound tools"
    : "could not be read. It may be damaged";
};

async function eachFile(
  files: FileItem[],
  onProgress: Progress,
  run: (item: FileItem, base: string, progress: Progress) => Promise<ResultItem[]>,
): Promise<ResultItem[]> {
  if (files.length === 0) throw new Error("Add a file first.");
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  const failed: string[] = [];
  for (const [i, item] of files.entries()) {
    try {
      results.push(...(await run(item, bases[i], (r) => onProgress((i + Math.min(1, r)) / files.length))));
    } catch (error) {
      failed.push(`${item.name} ${reason(error)}`);
    }
    onProgress((i + 1) / files.length);
  }
  if (results.length === 0) throw new Error(`${failed.join(". ")}.`);
  if (failed.length > 0) {
    const last = results[results.length - 1];
    last.note = [last.note, `Skipped: ${failed.join("; ")}.`].filter(Boolean).join(" ");
  }
  return results;
}

const NO_SOUND = "The sound could not be kept in this browser.";

async function sizeOf(m: Opened) {
  return { width: await m.video!.getDisplayWidth(), height: await m.video!.getDisplayHeight() };
}

/* ---------- video ---------- */

async function muteVideo(m: Opened, onProgress: Progress): Promise<Made> {
  if (!m.audio) throw new Error("has no sound to remove");
  return convert(m, { format: await sameFormat(m.input), audio: { discard: true } }, onProgress);
}

type VideoJob = Exclude<Extract<MediaToolOptions, { kind: `video-${string}` }>, { kind: "video-frames" }>;

async function runVideo(m: Opened, o: VideoJob, size: number, onProgress: Progress): Promise<Made> {
  const natural = await sizeOf(m);
  const finish = (made: Awaited<ReturnType<typeof convert>>, note?: string): Made => ({
    ...made,
    note: [note, made.soundLost ? NO_SOUND : ""].filter(Boolean).join(" ") || undefined,
  });

  switch (o.kind) {
    case "video-trim": {
      const end = Math.min(o.end ?? Infinity, m.duration);
      if (o.start >= end) throw new Error(`is only ${formatTime(m.duration)} long, so there is nothing to keep`);
      const trim = { start: o.start, end };
      const note = `${formatTime(end - o.start)} kept.`;
      if (!o.exact) {
        const made = await convert(
          m,
          { format: await sameFormat(m.input), trim, copy: { mode: "forced", shiftTolerance: Infinity } },
          onProgress,
        );
        return finish(made, "Cut without saving the picture again, so it may start a moment early.");
      }
      const to = await videoTarget("mp4", natural);
      const made = await convert(
        m,
        {
          format: to.format,
          trim,
          copy: false,
          video: { ...to.fit, codec: to.video, quality: new Quality("high") },
          audio: { codec: to.audio, quality: new Quality("high") },
        },
        onProgress,
      );
      return finish(made, note);
    }

    case "video-compress": {
      const smaller = shrinkTo(natural.width, natural.height, o.maxSide);
      const box = smaller ?? natural;
      const to = await videoTarget("mp4", box);
      const bitrate = targetBitrate(o.level, box.width * box.height, (size * 8) / m.duration);
      const made = await convert(
        m,
        {
          format: to.format,
          video: { ...(smaller ? { ...smaller, fit: "fill" as const } : to.fit), codec: to.video, quality: new Quality({ bitrate }) },
          audio: { codec: to.audio, quality: new Quality({ bitrate: o.level === "small" ? 64_000 : 96_000 }) },
        },
        onProgress,
      );
      if (made.blob.size >= size) throw new Error("is already as small as this setting makes it. Try a smaller one");
      return finish(made, `${box.width} × ${box.height}.`);
    }

    case "video-convert": {
      const to = await videoTarget(o.format, natural);
      // Asking for a codec the video already has means it is copied, not encoded again.
      const codec = await m.video!.getCodec();
      const keep = o.format === "webm" && (codec === "vp8" || codec === "vp9" || codec === "av1") ? codec : to.video;
      return finish(
        await convert(m, { format: to.format, video: { codec: keep, ...(keep === codec ? {} : to.fit) }, audio: { codec: to.audio } }, onProgress),
      );
    }

    case "video-crop": {
      const crop = cropRect(natural.width, natural.height, o);
      const to = await videoTarget("mp4", crop);
      const made = await convert(
        m,
        {
          format: to.format,
          video: { crop, codec: to.video, quality: new Quality("high") },
          audio: { codec: to.audio },
        },
        onProgress,
      );
      return finish(made, `${crop.width} × ${crop.height}.`);
    }

    case "video-resize": {
      const box = shrinkTo(natural.width, natural.height, o.side);
      if (!box) throw new Error(`is ${natural.width} × ${natural.height}, which is already that small`);
      const to = await videoTarget("mp4", box);
      const made = await convert(
        m,
        {
          format: to.format,
          video: { ...box, fit: "fill", codec: to.video, quality: new Quality("high") },
          audio: { codec: to.audio },
        },
        onProgress,
      );
      return finish(made, `${box.width} × ${box.height}.`);
    }

    case "video-rotate": {
      // A turn is a note in the file that every player follows. Few follow a mirror note, so that is drawn.
      if (!o.mirror) {
        return finish(
          await convert(m, { format: await sameFormat(m.input), video: { rotate: o.degrees } }, onProgress),
        );
      }
      const turned = o.degrees % 180 ? { width: natural.height, height: natural.width } : natural;
      const to = await videoTarget("mp4", turned);
      const made = await convert(
        m,
        {
          format: to.format,
          video: {
            ...to.fit,
            rotate: o.degrees,
            flip: true,
            allowTransformationMetadata: false,
            codec: to.video,
            quality: new Quality("high"),
          },
          audio: { codec: to.audio },
        },
        onProgress,
      );
      return finish(made);
    }

    case "video-speed":
      return speedVideo(m, o.speed, natural, o, onProgress);

    case "video-gif": {
      const end = Math.min(o.start + Math.min(o.length, MAX_GIF_SECONDS), m.duration);
      if (o.start >= m.duration) throw new Error(`is only ${formatTime(m.duration)} long`);
      const width = Math.min(o.width, natural.width);
      const height = Math.max(1, Math.round((width * natural.height) / natural.width));
      const count = Math.max(1, Math.round((end - o.start) * o.fps));
      const times = Array.from({ length: count }, (_, i) => o.start + i / o.fps);
      const writer = gifWriter({ width, height, delayMs: 1000 / o.fps, loop: true });
      let added = 0;
      for await (const { canvas } of stills(m, times, { width, height })) {
        const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
        writer.add(ctx.getImageData(0, 0, width, height));
        onProgress(++added / count);
        await new Promise((r) => setTimeout(r));
      }
      if (added === 0) throw new Error("has no picture at that time");
      return { blob: writer.finish(), ext: ".gif", note: `${width} × ${height}, ${added} frames.` };
    }
  }
}

async function* stills(m: Opened, times: number[], size: { width?: number; height?: number } = {}) {
  if (!(await m.video!.canDecode())) throw new Error("uses a video type this browser cannot open. Try Chrome, Edge or Safari");
  // Some videos start a little after zero; ask for their first frame rather than nothing.
  const first = await m.video!.getFirstTimestamp();
  const sink = new CanvasSink(m.video!, { ...size, ...(size.width ? { fit: "fill" as const } : {}), poolSize: 1 });
  for await (const frame of sink.canvasesAtTimestamps(times.map((t) => Math.max(t, first)))) {
    if (frame) yield frame;
  }
}

async function videoStills(item: FileItem, base: string, o: Extract<MediaToolOptions, { kind: "video-frames" }>, onProgress: Progress) {
  return withMedia(item.file, "video", async (m) => {
    // Sound often runs a little past the last picture.
    const times = frameTimes(o, await m.video!.computeDuration());
    if (times.length > MAX_FRAMES) {
      throw new Error(`would make ${times.length} pictures. The most is ${MAX_FRAMES}, so leave more time between them`);
    }
    const results: ResultItem[] = [];
    const digits = String(times.length).length;
    for await (const { canvas, timestamp } of stills(m, times)) {
      const type = o.format === "png" ? "image/png" : "image/jpeg";
      const blob =
        canvas instanceof HTMLCanvasElement
          ? await new Promise<Blob | null>((r) => canvas.toBlob(r, type, 0.92))
          : await canvas.convertToBlob({ type, quality: 0.92 });
      if (!blob) throw new Error("has frames too big for this device");
      const n = String(results.length + 1).padStart(digits, "0");
      results.push({ ...result(item, `${base}-${n}.${o.format}`, { blob, note: `At ${formatTime(timestamp)}` }), originalSize: 0 });
      onProgress(results.length / times.length);
    }
    if (results.length === 0) throw new Error("has no pictures in it");
    return results;
  });
}

/** Pictures get new times, and the sound is stretched so voices keep their pitch. */
async function speedVideo(
  m: Opened,
  speed: number,
  natural: { width: number; height: number },
  range: Range,
  onProgress: Progress,
): Promise<Made> {
  const video = m.video!;
  const from = range.start;
  const until = range.end === null ? m.duration : Math.min(range.end, m.duration);
  if (from >= m.duration) throw new Error(`is only ${formatTime(m.duration)} long`);
  const length = until - from;
  if (!(await video.canDecode())) throw new Error("uses a video type this browser cannot open. Try Chrome, Edge or Safari");
  const to = await videoTarget("mp4", natural);
  const target = new BufferTarget();
  const output = new Output({ format: to.format, target });
  const pictures = new VideoSampleSource({
    codec: to.video,
    quality: new Quality("high"),
    transform: { force: true, ...to.fit },
  });
  output.addVideoTrack(pictures);

  let sound: Sound | null = null;
  let soundLost = false;
  let voice: AudioSampleSource | null = null;
  if (m.audio) {
    // Without AAC (Firefox, some Linux builds) the sound goes in as Opus, which MP4 also holds.
    const codec = to.audio ?? ((await canEncodeAudio("opus")) ? ("opus" as const) : undefined);
    if (codec && (await m.audio.canDecode())) {
      sound = await soundRange(m, from, range.end === null ? null : until);
      voice = new AudioSampleSource({
        codec,
        quality: new Quality("high"),
        transform: {
          numberOfChannels: Math.min(2, sound.channels),
          // Opus only runs at 48 kHz.
          sampleRate: codec === "aac" && sound.rate === 44100 ? 44100 : 48000,
        },
      });
      output.addAudioTrack(voice);
    } else soundLost = true;
  }
  await output.start();

  const picturesDone = (async () => {
    let last = -1;
    for await (const sample of new VideoSampleSink(video).samples(from, until)) {
      // The sink starts at the picture showing at `from`, which can begin a little before it.
      const at = Math.max(0, sample.timestamp - from) / speed;
      onProgress(Math.min(0.99, (sample.timestamp - from) / length));
      // Faster than 60 pictures a second only makes the file bigger.
      if (last < 0 || at - last >= 1 / 61) {
        last = at;
        const duration = sample.duration / speed;
        sample.setTimestamp(at);
        sample.setDuration(duration);
        await pictures.add(sample);
      }
      sample.close();
    }
    pictures.close();
  })();
  const soundDone = (async () => {
    if (!sound || !voice) return;
    let at = 0;
    for await (const piece of stretch(decode(sound), sound.rate, speed)) {
      const n = piece[0].length;
      const data = new Float32Array(n * piece.length);
      piece.forEach((c, k) => data.set(c, k * n));
      const sample = new AudioSample({
        data,
        format: "f32-planar",
        numberOfChannels: piece.length,
        sampleRate: sound.rate,
        timestamp: at / sound.rate,
      });
      await voice.add(sample);
      sample.close();
      at += n;
    }
    voice.close();
  })();
  try {
    await Promise.all([picturesDone, soundDone]);
  } catch (error) {
    await output.cancel().catch(() => {});
    throw error;
  }
  await output.finalize();
  return {
    blob: new Blob([target.buffer!], { type: to.format.mimeType }),
    ext: to.format.fileExtension,
    note: [`Now ${formatTime(length / speed)} long.`, soundLost ? NO_SOUND : ""].filter(Boolean).join(" "),
  };
}

/* ---------- sound ---------- */

type SoundJob = Exclude<Extract<MediaToolOptions, { kind: `audio-${string}` }>, { kind: "audio-join" }>;

async function runSound(m: Opened, o: SoundJob, onProgress: Progress): Promise<Made> {
  // The sound of most videos already is what an M4A holds, so it can be lifted out untouched.
  if (o.kind === "audio-convert" && o.format === "m4a" && (await m.audio!.getCodec()) === "aac") {
    const { Mp4OutputFormat } = await import("mediabunny");
    const made = await convert(
      m,
      { format: new Mp4OutputFormat(), video: { discard: true }, tags: await songTags(m.input) },
      onProgress,
    );
    return { blob: new Blob([made.blob], { type: "audio/mp4" }), ext: ".m4a", note: "Copied as it was, with no quality loss." };
  }

  const s = o.kind === "audio-trim" ? await soundRange(m, o.start, o.end) : await soundRange(m);
  const heard = (from: Stream) => counted(from, s.frames, onProgress);
  let pieces: Stream;
  let rate = s.rate;
  let note: string | undefined;
  switch (o.kind) {
    case "audio-convert":
      pieces = heard(decode(s));
      break;
    case "audio-trim":
      pieces = withFades(s, heard(decode(s)), o);
      break;
    case "audio-volume": {
      let level = 10 ** (o.db / 20);
      let shown = o.db;
      if (o.mode === "even") {
        const peak = await peakOf(decode(s));
        if (peak < 1e-4) throw new Error("is silent from start to end");
        // One decibel of room, because MP3 and M4A can overshoot a little.
        level = 10 ** (-1 / 20) / peak;
        shown = 20 * Math.log10(level);
      }
      note = `${shown >= 0 ? "+" : "−"}${Math.abs(shown).toFixed(1)} dB.`;
      pieces = withFades(s, heard(decode(s)), { ...o, gain: level });
      break;
    }
    case "audio-speed":
      if (o.keepPitch) pieces = stretch(heard(decode(s)), s.rate, o.speed);
      else {
        // Like a tape running faster: the same samples, said to be at another rate.
        pieces = heard(decode(s));
        rate = Math.round(s.rate * o.speed);
      }
      break;
    case "audio-silence":
      pieces = removeSilence(heard(decode(s)), s.rate, o);
      break;
    case "audio-reverse":
      pieces = heard(decodeBackwards(s));
      break;
  }
  const made = await encodeSound([{ pieces, rate }], o, await songTags(m.input));
  if (o.kind === "audio-trim") note = `${formatTime(made.seconds)} kept.`;
  if (o.kind === "audio-speed") note = `Now ${formatTime(made.seconds)} long.`;
  if (o.kind === "audio-silence") {
    const saved = s.frames / s.rate - made.seconds;
    note = saved < 0.1 ? "No long pauses were found." : `${formatTime(saved)} of silence removed.`;
  }
  return { blob: made.blob, ext: `.${made.ext}`, note };
}

async function joinSounds(files: FileItem[], o: Extract<MediaToolOptions, { kind: "audio-join" }>, onProgress: Progress) {
  if (files.length < 2) throw new Error("Add at least two sounds to join.");
  let name = "";
  let rate = 0;
  const parts = async function* (): AsyncGenerator<SoundPart> {
    for (const [i, item] of files.entries()) {
      name = item.name;
      const m = await openMedia(item.file, "audio");
      try {
        const s = await soundRange(m);
        // The first sound sets the rate of the whole file.
        rate ||= s.rate;
        const heard = counted(stereo(decode(s)), s.frames, (r) => onProgress((i + r) / files.length));
        yield { pieces: resample(heard, s.rate, rate), rate };
      } finally {
        m.input.dispose();
      }
      if (o.gap > 0 && i < files.length - 1) yield { pieces: silence(o.gap * rate), rate };
    }
  };
  try {
    const made = await encodeSound(parts(), o);
    const total = files.reduce((sum, f) => sum + f.size, 0);
    return [
      {
        ...result(files[0], `joined.${made.ext}`, { blob: made.blob, note: `${files.length} sounds, ${formatTime(made.seconds)} in all.` }),
        originalSize: total,
      },
    ];
  } catch (error) {
    throw new Error(`${name} ${reason(error)}.`);
  }
}

/** Mono and stereo files can sit in one join, so all of them become stereo. */
async function* stereo(source: Stream) {
  for await (const piece of source) yield [piece[0], piece[1] ?? piece[0]];
}
async function* silence(frames: number) {
  const n = Math.round(frames);
  yield [new Float32Array(n), new Float32Array(n)];
}

/* ---------- entry ---------- */

const isVideoJob = (o: VideoJob | SoundJob): o is VideoJob => o.kind.startsWith("video-");

const SUFFIX: Record<Exclude<MediaToolOptions["kind"], "audio-join" | "video-frames">, string> = {
  "video-trim": "-trimmed",
  "video-compress": "-compressed",
  "video-convert": "",
  "video-crop": "-cropped",
  "video-resize": "-resized",
  "video-rotate": "-rotated",
  "video-speed": "-speed",
  "video-gif": "",
  "audio-convert": "",
  "audio-trim": "-trimmed",
  "audio-volume": "-volume",
  "audio-speed": "-speed",
  "audio-silence": "-no-silence",
  "audio-reverse": "-reversed",
};

export async function processMuteVideo(files: FileItem[], onProgress: Progress) {
  return eachFile(files, onProgress, (item, base, progress) =>
    withMedia(item.file, "video", async (m) => {
      const made = await muteVideo(m, progress);
      return [result(item, `${base}-muted${made.ext}`, made)];
    }),
  );
}

export async function processMedia(files: FileItem[], onProgress: Progress, o: ToolOptions): Promise<ResultItem[]> {
  if (!isMediaToolOptions(o)) throw new Error("This tool is missing its settings.");
  if (o.kind === "audio-join") return joinSounds(files, o, onProgress);
  return eachFile(files, onProgress, async (item, base, progress) => {
    if (o.kind === "video-frames") return videoStills(item, base, o, progress);
    const made = isVideoJob(o)
      ? await withMedia(item.file, "video", (m) => runVideo(m, o, item.size, progress))
      : await withMedia(item.file, "audio", (m) => runSound(m, o, progress));
    // Same name and type as the input would look like the same file.
    const name = `${base}${SUFFIX[o.kind]}${made.ext}`;
    return [result(item, name === item.name ? `${base}-new${made.ext}` : name, made)];
  });
}
