/**
 * Add Audio to Video: the video's pictures are copied packet for packet, untouched, and a new sound
 * track is written beside them: the music alone, or the music under the video's own sound.
 */
import {
  AudioSample,
  AudioSampleSource,
  BufferTarget,
  canEncodeAudio,
  EncodedPacketSink,
  EncodedVideoPacketSource,
  Mp4OutputFormat,
  Output,
  Quality,
  WebMOutputFormat,
} from "mediabunny";

import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";

import { resample, type Stream } from "./dsp";
import { decode, openMedia, soundRange, type Opened } from "./engine";
import { CUT_FADE, fit, mix, plan, stereo, UNDER } from "./mix";

export const RATE = 48000;

export type AddAudioSettings = { keep: boolean; loop: boolean };

const seconds = (s: number) => {
  if (s < 9.95) return `${Math.round(s * 10) / 10} s`;
  const whole = Math.round(s);
  return whole < 60 ? `${whole} s` : `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
};

/** A sound as 48 kHz stereo from `from` to `to` seconds of its own timeline. */
export async function soundOf(m: Opened, from?: number, to?: number): Promise<{ open: () => Stream; frames: number }> {
  const s = await soundRange(m, from, to ?? null);
  return { open: () => resample(stereo(decode(s)), s.rate, RATE), frames: Math.round((s.frames / s.rate) * RATE) };
}

export async function processAddAudio(
  files: FileItem[],
  onProgress: (ratio: number) => void,
  o: AddAudioSettings,
): Promise<ResultItem[]> {
  if (files.length !== 2) throw new Error("Add one video and one song or sound file.");
  const opened: Opened[] = [];
  try {
    for (const item of files) {
      opened.push(await openMedia(item.file, "either").catch((error: unknown) => {
        throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be read"}.`);
      }));
    }
    // The first file with pictures is the video; the other gives the sound, even if it is a video too.
    const v = opened[0].video ? 0 : opened[1].video ? 1 : -1;
    if (v < 0) throw new Error("Add a video. The other file gives it its sound.");
    const vm = opened[v];
    const mm = opened[1 - v];
    const videoItem = files[v];
    const musicItem = files[1 - v];
    if (!mm.audio) throw new Error(`${musicItem.name} has no sound in it.`);

    const track = vm.video!;
    const codec = await track.getCodec();
    const config = await track.getDecoderConfig();
    if (!codec || !config) throw new Error(`${videoItem.name} uses a video type this tool cannot copy. Convert it to MP4 first.`);
    const mp4 = new Mp4OutputFormat({ fastStart: "in-memory" });
    const format = mp4.getSupportedVideoCodecs().includes(codec) ? mp4 : new WebMOutputFormat();
    if (!format.getSupportedVideoCodecs().includes(codec)) {
      throw new Error(`${videoItem.name} uses a video type this tool cannot copy. Convert it to MP4 first.`);
    }
    const isMp4 = format === mp4;
    const soundCodec = isMp4 && (await canEncodeAudio("aac")) ? "aac" : (await canEncodeAudio("opus")) ? "opus" : null;
    if (!soundCodec) throw new Error("This browser cannot save sound in a video. Try Chrome, Edge or Safari.");

    const zero = await track.getFirstTimestamp();
    const end = await track.computeDuration();
    const length = end - zero;
    if (!(length > 0)) throw new Error(`${videoItem.name} is empty.`);
    const total = Math.round(length * RATE);

    const named = <T,>(name: string, job: Promise<T>) =>
      job.catch((error: unknown) => {
        throw new Error(`${name} ${error instanceof Error ? error.message : "could not be read"}.`);
      });
    const music = await named(musicItem.name, soundOf(mm));
    const musicSeconds = music.frames / RATE;
    const fitted = () => fit(music.open, total, { loop: o.loop, fade: Math.min(CUT_FADE * RATE, total / 4) });
    const keepOwn = o.keep && !!vm.audio;
    const own = keepOwn ? await named(videoItem.name, soundOf(vm, zero, end)) : null;
    const sound: Stream = own ? fit(() => mix(own.open(), fitted(), UNDER), total, { loop: false, fade: 0 }) : fitted();

    const target = new BufferTarget();
    const output = new Output({ format, target });
    const pictures = new EncodedVideoPacketSource(codec);
    const voice = new AudioSampleSource({ codec: soundCodec, quality: new Quality("high") });
    output.addVideoTrack(pictures, { rotation: await track.getRotation(), flip: await track.getFlip() });
    output.addAudioTrack(voice);
    await output.start();
    try {
      const picturesDone = (async () => {
        let first = true;
        for await (const packet of new EncodedPacketSink(track).packets()) {
          await pictures.add(packet.clone({ timestamp: packet.timestamp - zero }), first ? { decoderConfig: config } : undefined);
          first = false;
        }
        pictures.close();
      })();
      const soundDone = (async () => {
        let at = 0;
        let shown = -1;
        for await (const piece of sound) {
          const n = piece[0].length;
          if (!n) continue;
          const data = new Float32Array(n * 2);
          data.set(piece[0], 0);
          data.set(piece[1] ?? piece[0], n);
          const sample = new AudioSample({ data, format: "f32-planar", numberOfChannels: 2, sampleRate: RATE, timestamp: at / RATE });
          await voice.add(sample);
          sample.close();
          at += n;
          const percent = Math.floor((100 * at) / total);
          if (percent !== shown) {
            shown = percent;
            onProgress(Math.min(0.99, at / total));
            await new Promise((r) => setTimeout(r));
          }
        }
        voice.close();
      })();
      await Promise.all([picturesDone, soundDone]);
      await output.finalize();
    } catch (error) {
      await output.cancel().catch(() => {});
      throw error;
    }
    onProgress(1);

    const fitNote = plan(musicSeconds, length, o.loop);
    const parts = [`${seconds(length)} video with ${musicItem.name}`];
    if (fitNote.plays > 1) parts.push(`played ${fitNote.plays} times`);
    if (fitNote.cut) parts.push("faded out at the end");
    if (fitNote.short) parts.push(`which stops after ${seconds(musicSeconds)}`);
    let note = parts.join(", ") + ".";
    if (keepOwn) note += " The video's own sound plays over it.";
    else if (o.keep) note += " The video had no sound of its own.";
    if (!isMp4) note += " Saved as WebM, the only type that holds this video unchanged.";

    const blob = new Blob([target.buffer!], { type: format.mimeType });
    const [base] = batchBaseNames([videoItem.name]);
    return [
      {
        id: crypto.randomUUID(),
        name: `${base}-with-audio${format.fileExtension}`,
        size: blob.size,
        blob,
        originalSize: videoItem.size,
        note,
      },
    ];
  } finally {
    for (const m of opened) m.input.dispose();
  }
}
