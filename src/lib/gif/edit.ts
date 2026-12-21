/** Resize, speed up, slow down and reverse animated GIFs: frame streams written back by packFrames. */

import { gifLoops, packFrames, type CompressedGif, type Frame } from "./compress";
import { gifPictures, gifSize } from "./decode";

/** Browsers play a GIF frame shorter than 20 ms at 100 ms, so nothing goes below this. */
export const MIN_DELAY = 20;
/** Frames held at once for reversing: past this a phone tab runs out of memory. */
const REVERSE_BYTES = 400 * 1024 * 1024;

export type GifEdit =
  | { kind: "resize"; width: number; height: number }
  | { kind: "speed"; speed: number }
  | { kind: "reverse"; boomerang: boolean };

/** Each frame copied out of the decoder, which draws the next one into the same buffer. */
function* owned(frames: Iterable<Frame>): Generator<Frame> {
  for (const f of frames) yield { ...f, rgba: f.rgba.slice() };
}

/**
 * Every delay divided by `speed`, stored in GIF's 10 ms steps with the rounding carried on so the total
 * time stays right. A frame that would fall under MIN_DELAY is merged with the ones after it.
 */
export function* retime(frames: Iterable<Frame>, speed: number): Generator<Frame> {
  let held: Frame | null = null;
  let carry = 0;
  const settle = (f: Frame): Frame => {
    const exact = f.delayMs + carry;
    const stored = Math.max(MIN_DELAY, Math.round(exact / 10) * 10);
    carry = exact - stored;
    return { ...f, delayMs: stored };
  };
  for (const frame of frames) {
    const delayMs = frame.delayMs / speed;
    if (held && held.delayMs + carry < MIN_DELAY) {
      held.delayMs += delayMs;
      continue;
    }
    if (held) yield settle(held);
    held = { ...frame, delayMs };
  }
  if (held) yield settle(held);
}

/** Backwards, or forwards then backwards with the turning frames shown once. */
export function reverse(frames: Frame[], boomerang: boolean): Frame[] {
  const back = [...frames].reverse();
  return boomerang ? [...frames, ...back.slice(1, -1)] : back;
}

function collect(frames: Iterable<Frame>, width: number, height: number): Frame[] {
  const all: Frame[] = [];
  for (const f of frames) {
    all.push(f);
    if (all.length * width * height * 4 > REVERSE_BYTES) {
      throw new Error("has too many frames to reverse in a browser tab. Make it smaller or shorter first");
    }
  }
  return all;
}

export function editGif(
  bytes: Uint8Array,
  edit: GifEdit,
  onProgress?: (ratio: number) => void,
  breathe?: () => Promise<void>,
): Promise<CompressedGif> {
  const size = gifSize(bytes);
  const loops = gifLoops(bytes);
  const keep = { strength: "light" as const, dropFrames: false };
  switch (edit.kind) {
    case "resize":
      return packFrames(gifPictures(bytes), edit, { ...keep, from: size }, loops, onProgress, breathe);
    case "speed":
      return packFrames(retime(owned(gifPictures(bytes)), edit.speed), size, keep, loops, onProgress, breathe);
    case "reverse": {
      const frames = reverse(collect(owned(gifPictures(bytes)), size.width, size.height), edit.boomerang);
      if (frames.length === 0) throw new Error("has no pictures in it, or it is damaged");
      return packFrames(frames, size, keep, loops, onProgress, breathe);
    }
  }
}

/** The width and height for a new width, keeping the shape. */
export function resizedTo(from: { width: number; height: number }, width: number) {
  const w = Math.max(1, Math.round(width));
  return { width: w, height: Math.max(1, Math.round((from.height * w) / from.width)) };
}
