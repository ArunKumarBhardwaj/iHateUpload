import { AudioSampleSink, AudioSampleSource, BufferTarget, CanvasSource, canEncodeAudio, canEncodeVideo, Mp4OutputFormat, Output, Quality } from "mediabunny";

import { decodePicture } from "@/lib/image-tools/decode";
import type { FileItem, ResultItem } from "@/lib/job";

import { sortInputs, stageSize, type VideoShape } from "./audio-video-plan";
import { openMedia, songTags, type Progress } from "./engine";
import { formatTime } from "./settings";

/** Pictures a second. The picture never moves, so more would only cost time; players and sites take this. */
export const FPS = 5;

type Picture = { image: CanvasImageSource; width: number; height: number };

/** The picture over a blurred, slightly darkened copy of itself, so a picture of another shape has no bars. */
function paint(stage: HTMLCanvasElement, picture: Picture) {
  const ctx = stage.getContext("2d", { alpha: false })!;
  const { width: W, height: H } = stage;
  const cover = Math.max(W / picture.width, H / picture.height);
  const contain = Math.min(W / picture.width, H / picture.height);
  if (Math.abs(cover - contain) / contain > 0.01) {
    // Down to a few pixels and back up: a blur every browser draws the same way.
    const small = document.createElement("canvas");
    small.height = 16;
    small.width = Math.max(2, Math.round((16 * W) / H));
    const s = small.getContext("2d")!;
    const k = Math.max(small.width / picture.width, small.height / picture.height);
    s.drawImage(picture.image, (small.width - picture.width * k) / 2, (small.height - picture.height * k) / 2, picture.width * k, picture.height * k);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(small, 0, 0, W, H);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    ctx.fillRect(0, 0, W, H);
    small.width = small.height = 0;
  }
  const w = picture.width * contain;
  const h = picture.height * contain;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(picture.image, (W - w) / 2, (H - h) / 2, w, h);
}

/** No picture and no cover art: the song's title and artist on a dark card. */
function titleCard(stage: HTMLCanvasElement, title: string, artist: string) {
  const ctx = stage.getContext("2d", { alpha: false })!;
  const { width: W, height: H } = stage;
  ctx.fillStyle = "#171b26";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const size = Math.round(Math.min(W, H) * 0.075);
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const words = title.split(/\s+/);
  const lines: string[] = [];
  for (const word of words) {
    const last = lines[lines.length - 1];
    if (last && ctx.measureText(`${last} ${word}`).width < W * 0.8) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const shown = lines.slice(0, 4);
  const top = H / 2 - ((shown.length - 1) * size * 1.25) / 2 - (artist ? size * 0.5 : 0);
  shown.forEach((line, i) => ctx.fillText(line, W / 2, top + i * size * 1.25, W * 0.9));
  if (artist) {
    ctx.fillStyle = "#aab3c5";
    ctx.font = `400 ${Math.round(size * 0.6)}px system-ui, sans-serif`;
    ctx.fillText(artist, W / 2, top + shown.length * size * 1.25 + size * 0.2, W * 0.9);
  }
}

export async function processAudioToVideo(files: FileItem[], onProgress: Progress, shape: VideoShape): Promise<ResultItem[]> {
  const { sound, picture: pictureAt } = sortInputs(files.map((f) => ({ name: f.name, type: f.file.type })));
  const soundItem = files[sound];
  let m;
  try {
    m = await openMedia(soundItem.file, "audio");
    if (!(await m.audio!.canDecode())) throw new Error("uses a sound type this browser cannot open");
  } catch (error) {
    m?.input.dispose();
    throw new Error(`${soundItem.name} ${error instanceof Error ? error.message : "could not be read"}.`);
  }
  const stage = document.createElement("canvas");
  let bitmap: ImageBitmap | null = null;
  try {
    const tags = await songTags(m.input);
    let picture: Picture | null = null;
    let source: "yours" | "cover" | "title" = "title";
    if (pictureAt !== null) {
      const item = files[pictureAt];
      try {
        const decoded = await decodePicture(item.file, 4096);
        picture = { image: decoded.canvas, width: decoded.canvas.width, height: decoded.canvas.height };
      } catch {
        throw new Error(`${item.name} is not a picture this browser can open.`);
      }
      source = "yours";
    } else {
      const art = tags.images?.find((i) => i.kind === "coverFront") ?? tags.images?.[0];
      if (art) {
        bitmap = await createImageBitmap(new Blob([art.data as BlobPart], { type: art.mimeType })).catch(() => null);
        if (bitmap) {
          picture = { image: bitmap, width: bitmap.width, height: bitmap.height };
          source = "cover";
        }
      }
    }
    const size = stageSize(shape, picture);
    stage.width = size.width;
    stage.height = size.height;
    if (picture) paint(stage, picture);
    else titleCard(stage, tags.title?.trim() || soundItem.name.replace(/\.[^.]+$/, ""), tags.artist?.trim() ?? "");

    if (!(await canEncodeVideo("avc", size))) throw new Error("This browser cannot make MP4 video. Try Chrome, Edge or Safari.");
    // Firefox and some Linux builds have no AAC encoder; Opus also plays inside MP4.
    const soundCodec = (await canEncodeAudio("aac")) ? "aac" : (await canEncodeAudio("opus")) ? "opus" : null;
    if (!soundCodec) throw new Error("This browser cannot save sound in MP4. Try Chrome, Edge or Safari.");

    const audio = m.audio!;
    const zero = await audio.getFirstTimestamp();
    const length = m.duration - zero;
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const pictures = new CanvasSource(stage, { codec: "avc", quality: new Quality("high"), keyFrameInterval: 2 });
    const voice = new AudioSampleSource({
      codec: soundCodec,
      quality: new Quality("high"),
      transform: { numberOfChannels: 2, sampleRate: 48000 },
    });
    output.addVideoTrack(pictures, { frameRate: FPS });
    output.addAudioTrack(voice);
    await output.start();
    try {
      const picturesDone = (async () => {
        const count = Math.max(1, Math.ceil(length * FPS));
        for (let k = 0; k < count; k++) {
          const t = k / FPS;
          await pictures.add(t, Math.min(1 / FPS, length - t));
        }
      })();
      const soundDone = (async () => {
        for await (const sample of new AudioSampleSink(audio).samples()) {
          try {
            const t = sample.timestamp - zero;
            if (t >= 0) {
              sample.setTimestamp(t);
              await voice.add(sample);
              onProgress(Math.min(0.99, t / length));
            }
          } finally {
            sample.close();
          }
        }
      })();
      await Promise.all([picturesDone, soundDone]);
      pictures.close();
      voice.close();
      await output.finalize();
    } catch (error) {
      await output.cancel().catch(() => {});
      throw error;
    }
    onProgress(1);
    const blob = new Blob([target.buffer!], { type: "video/mp4" });
    const said = {
      yours: "",
      cover: " The song's own cover art is the picture.",
      title: " No picture was added and the song has no cover art, so its title is shown.",
    }[source];
    return [
      {
        id: crypto.randomUUID(),
        name: `${soundItem.name.replace(/\.[^.]+$/, "") || "video"}.mp4`,
        size: blob.size,
        blob,
        originalSize: files.reduce((sum, f) => sum + f.size, 0),
        note: `${formatTime(length)} video, ${size.width}×${size.height}.${said}`,
      },
    ];
  } finally {
    m.input.dispose();
    bitmap?.close();
    stage.width = stage.height = 0;
  }
}
