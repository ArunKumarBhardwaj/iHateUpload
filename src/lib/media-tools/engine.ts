/** Reading and writing media with Mediabunny (MPL-2.0). Encoding uses the browser's own WebCodecs. */
import {
  ALL_FORMATS,
  AudioSample,
  AudioSampleSink,
  AudioSampleSource,
  BlobSource,
  BufferTarget,
  Conversion,
  Input,
  MkvOutputFormat,
  MovOutputFormat,
  Mp3OutputFormat,
  Mp4OutputFormat,
  Output,
  Quality,
  WavOutputFormat,
  WebMOutputFormat,
  canEncodeAudio,
  canEncodeVideo,
  type ConversionOptions,
  type InputAudioTrack,
  type InputVideoTrack,
  type MetadataTags,
  type OutputFormat,
} from "mediabunny";

import { gain, type Piece, type Stream } from "./dsp";
import { evenSize, type SoundOut } from "./settings";

export type Progress = (ratio: number) => void;
export type Opened = {
  input: Input;
  duration: number;
  video: InputVideoTrack | null;
  audio: InputAudioTrack | null;
};

/** The caller disposes `input`; `withMedia` does it for you. */
export async function openMedia(file: Blob, need: "video" | "audio" | "either"): Promise<Opened> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  try {
    if (!(await input.canRead())) throw new Error("is not a video or audio file this tool can open");
    const video = await input.getPrimaryVideoTrack();
    const audio = await input.getPrimaryAudioTrack();
    if (need === "video" && !video) throw new Error("has no video in it");
    if (need === "audio" && !audio) throw new Error("has no sound in it");
    if (!video && !audio) throw new Error("has no video or sound in it");
    const duration = await input.computeDuration();
    if (!(duration > 0)) throw new Error("is empty");
    return { input, video, audio, duration };
  } catch (error) {
    input.dispose();
    throw error;
  }
}

export async function withMedia<T>(file: Blob, need: "video" | "audio", run: (m: Opened) => Promise<T>): Promise<T> {
  const media = await openMedia(file, need);
  try {
    return await run(media);
  } finally {
    media.input.dispose();
  }
}

/** Turns a container into its output twin, so lossless jobs keep the format they came in. */
export async function sameFormat(input: Input): Promise<OutputFormat> {
  const mime = await input.getMimeType();
  if (mime.includes("quicktime")) return new MovOutputFormat();
  if (mime.includes("webm")) return new WebMOutputFormat();
  if (mime.includes("matroska")) return new MkvOutputFormat();
  return new Mp4OutputFormat();
}

type Plan = Omit<ConversionOptions, "input" | "output"> & { format: OutputFormat };

/** One file through Mediabunny's converter, which copies tracks untouched whenever it can. */
export async function convert(m: Opened, { format, ...plan }: Plan, onProgress: Progress) {
  const target = new BufferTarget();
  const job = await Conversion.init({
    tracks: "primary",
    showWarnings: false,
    ...plan,
    input: m.input,
    output: new Output({ format, target }),
  });
  const lost = job.discardedTracks.filter((d) => d.reason !== "discarded_by_user");
  if (!job.isValid || lost.some((d) => d.track.type === "video")) {
    throw new Error(
      lost.some((d) => d.reason === "undecodable_source_codec" || d.reason === "unknown_source_codec")
        ? "uses a video type this browser cannot open. Try Chrome, Edge or Safari"
        : "cannot be saved in this format by this browser. Try Chrome, Edge or Safari",
    );
  }
  job.onProgress = (ratio) => onProgress(ratio);
  await job.execute();
  return {
    blob: new Blob([target.buffer!], { type: format.mimeType }),
    ext: format.fileExtension,
    soundLost: lost.some((d) => d.track.type === "audio"),
  };
}

/** The best video settings this browser can encode: H.264 in MP4, or VP9/VP8 in WebM. */
export async function videoTarget(format: "mp4" | "webm", size: { width: number; height: number }) {
  const even = format === "mp4" ? evenSize(size) : null;
  const at = even ?? size;
  // Set only when the size has to change, so a video that fits can still be copied untouched.
  const fit = even ? { ...even, fit: "fill" as const } : {};
  const aac = format === "mp4" && (await canEncodeAudio("aac"));
  if (format === "mp4") {
    if (!(await canEncodeVideo("avc", at))) {
      throw new Error("cannot be saved as MP4 by this browser at this size. Try Chrome, Edge or Safari");
    }
    // Firefox has no AAC encoder; Opus also works inside MP4.
    return { format: new Mp4OutputFormat(), video: "avc" as const, fit, audio: aac ? ("aac" as const) : undefined };
  }
  const codec = (await canEncodeVideo("vp9", at)) ? ("vp9" as const) : ("vp8" as const);
  return { format: new WebMOutputFormat(), video: codec, fit, audio: "opus" as const };
}

/* ---------- sound as a stream ---------- */

const toPiece = (s: AudioSample): Piece =>
  Array.from({ length: s.numberOfChannels }, (_, planeIndex) => {
    const plane = new Float32Array(s.numberOfFrames);
    s.copyTo(plane, { planeIndex, format: "f32-planar" });
    return plane;
  });

export type Sound = { track: InputAudioTrack; rate: number; channels: number; start: number; frames: number };

/** The part of a sound between two times. Positions are whole frames from `start`. */
export async function soundRange(m: Opened, from = 0, to: number | null = null): Promise<Sound> {
  const track = m.audio!;
  if (!(await track.canDecode())) throw new Error("uses a sound type this browser cannot open");
  const rate = await track.getSampleRate();
  const end = Math.min(to ?? Infinity, await track.computeDuration());
  if (!(end > from)) throw new Error(`is only ${end.toFixed(1)} seconds long`);
  return { track, rate, channels: await track.getNumberOfChannels(), start: from, frames: Math.round((end - from) * rate) };
}

/** Frames `a` to `b` of a sound, every one present: gaps in the file come out as silence. */
async function* frames(s: Sound, a: number, b: number): AsyncGenerator<Piece> {
  let at = a;
  const silence = function* (until: number) {
    while (at < until) {
      const n = Math.min(until - at, s.rate);
      at += n;
      yield Array.from({ length: s.channels }, () => new Float32Array(n));
    }
  };
  // Starting a little early lets codecs such as AAC settle before the first frame that counts.
  const from = Math.max(await s.track.getFirstTimestamp(), s.start + a / s.rate - 0.1);
  for await (const sample of new AudioSampleSink(s.track).samples(from, s.start + b / s.rate)) {
    const first = Math.round((sample.timestamp - s.start) * s.rate);
    const piece = toPiece(sample);
    const count = sample.numberOfFrames;
    sample.close();
    // Timestamps are rounded in many files; a few frames either way is not a gap.
    const begin = Math.abs(first - at) <= 64 && at > a ? at : first;
    if (begin + count <= at || begin >= b) continue;
    yield* silence(begin);
    const skip = at - begin;
    const take = Math.min(count, b - begin);
    if (take <= skip) continue;
    at += take - skip;
    yield piece.map((c) => c.subarray(skip, take));
  }
  yield* silence(b);
}

export const decode = (s: Sound): Stream => frames(s, 0, s.frames);

/** The sound backwards, read from the end a few seconds at a time. */
export async function* decodeBackwards(s: Sound): AsyncGenerator<Piece> {
  const step = s.rate * 5;
  for (let b = s.frames; b > 0; b -= step) {
    const a = Math.max(0, b - step);
    const block = Array.from({ length: s.channels }, () => new Float32Array(b - a));
    let at = 0;
    for await (const piece of frames(s, a, b)) {
      block.forEach((c, k) => c.set(piece[k], at));
      at += piece[0].length;
    }
    yield block.map((c) => c.reverse());
  }
}

const EXT = { mp3: "mp3", m4a: "m4a", wav: "wav" };
const MIME = { mp3: "audio/mpeg", m4a: "audio/mp4", wav: "audio/wav" };

async function ensureEncoder(format: SoundOut["format"]) {
  if (format === "mp3" && !(await canEncodeAudio("mp3"))) {
    const { registerMp3Encoder } = await import("@mediabunny/mp3-encoder");
    registerMp3Encoder();
  }
  if (format === "m4a" && !(await canEncodeAudio("aac"))) {
    throw new Error("cannot be saved as M4A by this browser. Choose MP3");
  }
}

/** Song details that belong to the sound. Places and device names from a video do not come along. */
export async function songTags(input: Input): Promise<MetadataTags> {
  const t = await input.getMetadataTags();
  const { title, artist, album, albumArtist, trackNumber, tracksTotal, discNumber, discsTotal, genre, date, lyrics, images } = t;
  return { title, artist, album, albumArtist, trackNumber, tracksTotal, discNumber, discsTotal, genre, date, lyrics, images };
}

export type SoundPart = { pieces: Stream; rate: number };

/** Encodes one or more streams back to back into a single file. */
export async function encodeSound(parts: AsyncIterable<SoundPart> | SoundPart[], out: SoundOut, tags: MetadataTags = {}) {
  await ensureEncoder(out.format);
  const target = new BufferTarget();
  const format =
    out.format === "mp3" ? new Mp3OutputFormat() : out.format === "m4a" ? new Mp4OutputFormat() : new WavOutputFormat();
  const output = new Output({ format, target });
  let source: AudioSampleSource | null = null;
  let time = 0;
  for await (const { pieces, rate } of parts) {
    for await (const piece of pieces) {
      const n = piece[0].length;
      if (n === 0) continue;
      if (!source) {
        // MP3 and AAC encoders only take the usual rates; phone recordings come in others.
        const usual = rate === 44100 || rate === 48000;
        source = new AudioSampleSource({
          codec: out.format === "mp3" ? "mp3" : out.format === "m4a" ? "aac" : "pcm-s16",
          ...(out.format === "wav" ? {} : { quality: new Quality({ bitrate: out.kbps * 1000 }) }),
          transform: {
            sampleRate: out.format === "wav" || usual ? rate : 48000,
            numberOfChannels: Math.min(2, piece.length),
          },
        });
        output.addAudioTrack(source);
        output.setMetadataTags(tags);
        await output.start();
      }
      const data = new Float32Array(n * piece.length);
      piece.forEach((c, k) => data.set(c, k * n));
      const sample = new AudioSample({ data, format: "f32-planar", numberOfChannels: piece.length, sampleRate: rate, timestamp: time });
      await source.add(sample);
      sample.close();
      time += n / rate;
    }
  }
  if (!source) {
    await output.cancel();
    throw new Error("has nothing but silence at this setting");
  }
  await output.finalize();
  return { blob: new Blob([target.buffer!], { type: MIME[out.format] }), ext: EXT[out.format], seconds: time };
}

/** Counts frames as they pass, for the progress bar. */
export async function* counted(source: Stream, total: number, onProgress: Progress): AsyncGenerator<Piece> {
  let done = 0;
  let shown = -1;
  for await (const piece of source) {
    done += piece[0].length;
    const percent = Math.floor((done / total) * 100);
    if (percent !== shown) {
      shown = percent;
      onProgress(Math.min(1, done / total));
      // Lets the page paint while a long file is worked on.
      await new Promise((r) => setTimeout(r));
    }
    yield piece;
  }
}

export const withFades = (s: Sound, pieces: Stream, o: { gain?: number; fadeIn: number; fadeOut: number }) =>
  gain(pieces, { gain: o.gain ?? 1, fadeIn: o.fadeIn * s.rate, fadeOut: o.fadeOut * s.rate, total: s.frames });
