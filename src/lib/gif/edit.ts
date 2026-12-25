/** Resize, speed up, slow down, reverse, turn and flip animated GIFs: frame streams written back by packFrames. */

import { gifLoops, packFrames, type CompressedGif, type Frame } from "./compress";
import { gifPictures, gifSize } from "./decode";

/** Browsers play a GIF frame shorter than 20 ms at 100 ms, so nothing goes below this. */
export const MIN_DELAY = 20;
/** Frames held at once for reversing: past this a phone tab runs out of memory. */
const REVERSE_BYTES = 400 * 1024 * 1024;

export type GifEdit =
  | { kind: "resize"; width: number; height: number }
  | { kind: "speed"; speed: number }
  | { kind: "reverse"; boomerang: boolean }
  | { kind: "turn"; degrees: Turn; flip: Flip }
  | ({ kind: "crop" } & Area);

/** Whole pixels, inside the picture. */
export type Area = { left: number; top: number; width: number; height: number };

/** Clockwise. */
export type Turn = 0 | 90 | 180 | 270;
export type Flip = "none" | "mirror" | "upside-down";

/**
 * One frame flipped, then turned clockwise. Mirror swaps left and right, upside-down swaps top and
 * bottom. A quarter turn swaps the width and height.
 */
export function turnRgba(rgba: Uint8ClampedArray, width: number, height: number, degrees: Turn, flip: Flip) {
  const sideways = degrees === 90 || degrees === 270;
  const w = sideways ? height : width;
  const h = sideways ? width : height;
  const out = new Uint8ClampedArray(rgba.length);
  const at = rgba.byteOffset % 4 === 0 ? rgba : rgba.slice();
  const src = new Uint32Array(at.buffer, at.byteOffset, width * height);
  const dst = new Uint32Array(out.buffer);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Where this pixel was in the flipped picture before the turn.
      let fx = x;
      let fy = y;
      if (degrees === 90) [fx, fy] = [y, height - 1 - x];
      else if (degrees === 180) [fx, fy] = [width - 1 - x, height - 1 - y];
      else if (degrees === 270) [fx, fy] = [width - 1 - y, x];
      if (flip === "mirror") fx = width - 1 - fx;
      if (flip === "upside-down") fy = height - 1 - fy;
      dst[y * w + x] = src[fy * width + fx];
    }
  }
  return { rgba: out, width: w, height: h };
}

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

/** The pixels inside `area` of a picture `width` pixels wide. */
export function cropRgba(rgba: Uint8ClampedArray, width: number, area: Area): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(area.width * area.height * 4);
  for (let y = 0; y < area.height; y++) {
    const from = ((area.top + y) * width + area.left) * 4;
    out.set(rgba.subarray(from, from + area.width * 4), y * area.width * 4);
  }
  return out;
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
    case "turn": {
      const sideways = edit.degrees === 90 || edit.degrees === 270;
      const out = sideways ? { width: size.height, height: size.width } : size;
      const turned = function* () {
        for (const f of gifPictures(bytes)) yield { ...f, rgba: turnRgba(f.rgba, size.width, size.height, edit.degrees, edit.flip).rgba };
      };
      return packFrames(turned(), out, keep, loops, onProgress, breathe);
    }
    case "crop": {
      const cropped = function* () {
        for (const f of gifPictures(bytes)) yield { ...f, rgba: cropRgba(f.rgba, size.width, edit) };
      };
      return packFrames(cropped(), { width: edit.width, height: edit.height }, keep, loops, onProgress, breathe);
    }
  }
}

/** The width and height for a new width, keeping the shape. */
export function resizedTo(from: { width: number; height: number }, width: number) {
  const w = Math.max(1, Math.round(width));
  return { width: w, height: Math.max(1, Math.round((from.height * w) / from.width)) };
}
