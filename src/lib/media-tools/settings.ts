/** Options for the video and audio tools, with the rules that say when they are ready. */

export type AudioFormat = "mp3" | "m4a" | "wav";
export type SoundOut = { format: AudioFormat; kbps: 96 | 128 | 192 | 320 };
/** Seconds. A null end means "to the end of the file". */
export type Range = { start: number; end: number | null };
export type CropRatio = "1:1" | "9:16" | "4:5" | "16:9" | "4:3";

export type MediaToolOptions =
  | ({ kind: "video-trim"; exact: boolean } & Range)
  | { kind: "video-compress"; level: "light" | "balanced" | "small"; maxSide: 0 | 1080 | 720 | 480 }
  | { kind: "video-convert"; format: "mp4" | "webm" }
  | { kind: "video-crop"; ratio: CropRatio; x: number; y: number }
  | { kind: "video-resize"; side: 1080 | 720 | 480 | 360 }
  | { kind: "video-rotate"; degrees: 0 | 90 | 180 | 270; mirror: boolean }
  | ({ kind: "video-speed"; speed: number } & Range)
  | { kind: "video-gif"; start: number; length: number; width: number; fps: 5 | 10 | 15 | 20 }
  | { kind: "video-frames"; mode: "count" | "every"; count: number; every: number; format: "jpg" | "png" }
  | ({ kind: "audio-convert" } & SoundOut)
  | ({ kind: "audio-trim"; fadeIn: number; fadeOut: number } & Range & SoundOut)
  | ({ kind: "audio-join"; gap: number } & SoundOut)
  | ({ kind: "audio-volume"; mode: "even" | "gain"; db: number; fadeIn: number; fadeOut: number } & SoundOut)
  | ({ kind: "audio-speed"; speed: number; keepPitch: boolean } & SoundOut)
  | ({ kind: "audio-silence"; threshold: number; minPause: number } & SoundOut)
  | ({ kind: "audio-reverse" } & SoundOut);

export type MediaUi = MediaToolOptions["kind"];

const SOUND: SoundOut = { format: "mp3", kbps: 192 };

export const MEDIA_DEFAULTS: { [K in MediaUi]: Extract<MediaToolOptions, { kind: K }> } = {
  "video-trim": { kind: "video-trim", start: 0, end: null, exact: true },
  "video-compress": { kind: "video-compress", level: "balanced", maxSide: 0 },
  "video-convert": { kind: "video-convert", format: "mp4" },
  "video-crop": { kind: "video-crop", ratio: "1:1", x: 50, y: 50 },
  "video-resize": { kind: "video-resize", side: 720 },
  "video-rotate": { kind: "video-rotate", degrees: 90, mirror: false },
  "video-speed": { kind: "video-speed", speed: 1.5, start: 0, end: null },
  "video-gif": { kind: "video-gif", start: 0, length: 5, width: 480, fps: 10 },
  "video-frames": { kind: "video-frames", mode: "count", count: 10, every: 5, format: "jpg" },
  "audio-convert": { kind: "audio-convert", ...SOUND },
  "audio-trim": { kind: "audio-trim", start: 0, end: null, fadeIn: 0, fadeOut: 0, ...SOUND },
  "audio-join": { kind: "audio-join", gap: 0, ...SOUND },
  "audio-volume": { kind: "audio-volume", mode: "even", db: 6, fadeIn: 0, fadeOut: 0, ...SOUND },
  "audio-speed": { kind: "audio-speed", speed: 1.25, keepPitch: true, ...SOUND },
  "audio-silence": { kind: "audio-silence", threshold: -40, minPause: 0.6, ...SOUND },
  "audio-reverse": { kind: "audio-reverse", ...SOUND },
};

export const isMediaUi = (ui: string): ui is MediaUi => ui in MEDIA_DEFAULTS;
export const isMediaToolOptions = (o: { kind: string }): o is MediaToolOptions => o.kind in MEDIA_DEFAULTS;

export const MAX_GIF_SECONDS = 30;
export const MAX_FRAMES = 200;

export function mediaOptionsReady(o: MediaToolOptions): boolean {
  switch (o.kind) {
    case "video-trim":
    case "audio-trim":
      return (o.start > 0 || o.end !== null) && (o.end === null || o.end > o.start);
    case "video-rotate":
      return o.degrees !== 0 || o.mirror;
    case "video-speed":
      // A part of the video at its own speed is a trim, and that is fine too.
      return (o.speed !== 1 || o.start > 0 || o.end !== null) && (o.end === null || o.end > o.start);
    case "audio-speed":
      return o.speed !== 1;
    case "audio-volume":
      return o.mode === "even" || o.db !== 0 || o.fadeIn > 0 || o.fadeOut > 0;
    default:
      return true;
  }
}

export function mediaOptionsHint(o: MediaToolOptions): string {
  switch (o.kind) {
    case "video-trim":
      return "Play the video, pause where the clip should start or end, and press the matching button.";
    case "video-compress":
      return "Pick how small. If a video cannot get smaller, you get told and keep the original.";
    case "video-convert":
      return "When the video already fits the new format it is repacked, with no quality loss.";
    case "video-crop":
      return "Pick a shape, then slide the frame over the part to keep.";
    case "video-resize":
      return "Videos only get smaller, never stretched bigger.";
    case "video-rotate":
      return "Turning keeps the full quality. Mirroring has to save the video again.";
    case "video-speed":
      return "Voices keep their normal pitch at any speed. Set a start or end to keep only that part.";
    case "video-gif":
      return `Pick up to ${MAX_GIF_SECONDS} seconds. Short and narrow keeps the file small.`;
    case "video-frames":
      return "Saves still pictures from the video at its full size.";
    case "audio-convert":
      return "MP3 plays everywhere. WAV is full quality but about ten times bigger.";
    case "audio-trim":
      return "Play the sound, pause where it should start or end, and press the matching button.";
    case "audio-join":
      return "The sounds play one after another, in the order shown.";
    case "audio-volume":
      return "Full level makes a quiet recording as loud as it can go without distortion.";
    case "audio-speed":
      return "Good for long talks, or for slowing down music to practise.";
    case "audio-silence":
      return "Long pauses are cut short, so speech still sounds natural.";
    case "audio-reverse":
      return "Plays the whole sound backwards.";
  }
}

/** "83.5" → "1:23.5". Hours only when there are any. */
export function formatTime(seconds: number): string {
  const tenths = Math.max(0, Math.round(seconds * 10));
  const h = Math.floor(tenths / 36000);
  const m = Math.floor((tenths % 36000) / 600);
  const s = Math.floor((tenths % 600) / 10);
  const rest = tenths % 10;
  const tail = `${String(s).padStart(2, "0")}${rest ? `.${rest}` : ""}`;
  return h ? `${h}:${String(m).padStart(2, "0")}:${tail}` : `${m}:${tail}`;
}

/** Reads "90", "1:30", "1:02:03.5". Null when it is not a time. */
export function parseTime(text: string): number | null {
  const parts = text.trim().split(":");
  if (parts.length > 3 || !parts.every((p, i) => (i === parts.length - 1 ? /^\d+([.,]\d+)?$/ : /^\d+$/).test(p))) {
    return null;
  }
  return parts.reduce((sum, p) => sum * 60 + Number(p.replace(",", ".")), 0);
}

/** The largest frame of that shape, placed by percentage. Even sizes, because H.264 needs them. */
export function cropRect(width: number, height: number, o: { ratio: CropRatio; x: number; y: number }) {
  const [a, b] = o.ratio.split(":").map(Number);
  const even = (n: number) => Math.max(2, Math.floor(n / 2) * 2);
  const w = even(Math.min(width, (height * a) / b));
  const h = even(Math.min(height, (width * b) / a));
  return {
    left: Math.round(((width - w) * o.x) / 100),
    top: Math.round(((height - h) * o.y) / 100),
    width: w,
    height: h,
  };
}

/** H.264 only holds even sizes, so an odd video loses one row or column of pixels. */
export function evenSize({ width, height }: { width: number; height: number }) {
  const even = (n: number) => Math.max(2, n - (n % 2));
  return width % 2 || height % 2 ? { width: even(width), height: even(height) } : null;
}

/** Scales so the short side is `side`, as "720p" means for both wide and upright videos. Null when already small enough. */
export function shrinkTo(width: number, height: number, side: number): { width: number; height: number } | null {
  const short = Math.min(width, height);
  if (!side || short <= side) return null;
  const even = (n: number) => Math.max(2, Math.round((n * side) / short / 2) * 2);
  return { width: even(width), height: even(height) };
}

/** Bits per second for a smaller video: never more than a share of what it has now. */
export function targetBitrate(
  level: "light" | "balanced" | "small",
  pixels: number,
  source: number,
): number {
  const perPixel = { light: 3, balanced: 1.8, small: 1 }[level];
  const share = { light: 0.75, balanced: 0.5, small: 0.28 }[level];
  return Math.round(Math.max(100_000, Math.min(pixels * perPixel, source * share)));
}

/** When to grab stills, in seconds. */
export function frameTimes(
  o: { mode: "count" | "every"; count: number; every: number },
  duration: number,
): number[] {
  if (o.mode === "count") {
    // The middle of equal parts: the very first and last frames are often black.
    return Array.from({ length: o.count }, (_, i) => ((i + 0.5) * duration) / o.count);
  }
  const n = Math.max(1, Math.ceil(duration / o.every - 1e-6));
  return Array.from({ length: n }, (_, i) => i * o.every);
}
