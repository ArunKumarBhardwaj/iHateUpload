/**
 * Compress GIF: decode every frame, then write it back the way GIF optimisers do.
 * - Each frame keeps only the rectangle that changed since the one before.
 * - Inside it, pixels that did not change (or changed less than the tolerance) become see-through,
 *   so the old picture shows through and LZW packs the runs into almost nothing.
 * - Each frame gets a palette only as large as the colours it uses, with fewer colours when stronger.
 * - Optional: a smaller picture and every other frame dropped, their time added to the frame kept.
 */

import { lzw, quantise } from "@/lib/image-tools/gif";

import { gifPictures, gifSize } from "./decode";

export type GifStrength = "light" | "medium" | "strong";

/** Most colours a frame may use, and how far a colour may drift before it counts as changed. */
export const STRENGTH: Record<GifStrength, { colours: number; tolerance: number }> = {
  light: { colours: 256, tolerance: 0 },
  medium: { colours: 128, tolerance: 6 },
  strong: { colours: 48, tolerance: 16 },
};

export type CompressGifSettings = {
  strength: GifStrength;
  /** Percent of the original width and height. */
  scale: number;
  dropFrames: boolean;
};

export type CompressedGif = {
  bytes: Uint8Array<ArrayBuffer>;
  width: number;
  height: number;
  /** Frames in the source and in the result. */
  framesIn: number;
  framesOut: number;
};

/** How many times the GIF plays: 0 is forever, null means no loop block, which browsers play once. */
export function gifLoops(bytes: Uint8Array): number | null {
  const tag = [..."NETSCAPE2.0"].map((c) => c.charCodeAt(0));
  outer: for (let i = 0; i + tag.length + 5 <= bytes.length; i++) {
    for (let k = 0; k < tag.length; k++) if (bytes[i + k] !== tag[k]) continue outer;
    const at = i + tag.length;
    if (bytes[at] === 3 && bytes[at + 1] === 1) return bytes[at + 2] | (bytes[at + 3] << 8);
  }
  return null;
}

/** Area-average resize of RGBA, weighting colour by alpha so see-through pixels add no colour. */
export function shrinkRgba(src: Uint8ClampedArray, w: number, h: number, nw: number, nh: number): Uint8ClampedArray<ArrayBuffer> {
  const taps = (from: number, to: number) => {
    const step = from / to;
    return Array.from({ length: to }, (_, o) => {
      const start = o * step;
      const end = start + step;
      const list: [number, number][] = [];
      for (let s = Math.floor(start); s < Math.min(from, Math.ceil(end)); s++) {
        const weight = Math.min(end, s + 1) - Math.max(start, s);
        if (weight > 0) list.push([s, weight / step]);
      }
      return list;
    });
  };
  const xs = taps(w, nw);
  const ys = taps(h, nh);
  // Rows first: premultiplied floats, nw × h.
  const mid = new Float32Array(nw * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < nw; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [s, wt] of xs[x]) {
        const i = (y * w + s) * 4;
        const al = (src[i + 3] / 255) * wt;
        r += src[i] * al;
        g += src[i + 1] * al;
        b += src[i + 2] * al;
        a += al;
      }
      const o = (y * nw + x) * 4;
      mid[o] = r;
      mid[o + 1] = g;
      mid[o + 2] = b;
      mid[o + 3] = a;
    }
  }
  const out = new Uint8ClampedArray(nw * nh * 4);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nw; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [s, wt] of ys[y]) {
        const i = (s * nw + x) * 4;
        r += mid[i] * wt;
        g += mid[i + 1] * wt;
        b += mid[i + 2] * wt;
        a += mid[i + 3] * wt;
      }
      const o = (y * nw + x) * 4;
      // GIF pixels are either solid or see-through; mostly covered counts as solid.
      if (a >= 0.5) {
        out[o] = r / a;
        out[o + 1] = g / a;
        out[o + 2] = b / a;
        out[o + 3] = 255;
      }
    }
  }
  return out;
}

/** Nearest-pixel enlargement: pixel art and text stay sharp instead of turning to mush. */
export function growRgba(src: Uint8ClampedArray, w: number, h: number, nw: number, nh: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(nw * nh * 4);
  const out32 = new Uint32Array(out.buffer);
  const src32 = new Uint32Array(src.buffer, src.byteOffset, w * h);
  for (let y = 0; y < nh; y++) {
    const row = Math.min(h - 1, Math.floor(((y + 0.5) * h) / nh)) * w;
    for (let x = 0; x < nw; x++) out32[y * nw + x] = src32[row + Math.min(w - 1, Math.floor(((x + 0.5) * w) / nw))];
  }
  return out;
}

/** Smaller pictures are averaged, larger ones enlarged pixel by pixel. */
export const resizeRgba = (src: Uint8ClampedArray, w: number, h: number, nw: number, nh: number) =>
  nw <= w && nh <= h ? shrinkRgba(src, w, h, nw, nh) : growRgba(src, w, h, nw, nh);

const u16 = (n: number) => [n & 255, (n >> 8) & 255];
const key15 = (d: Uint8ClampedArray, i: number) => ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);

const rgb24 = (d: Uint8ClampedArray, i: number) => (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];

/** The frame's own colours when they fit, so nothing is rounded; null when there are more than `room`. */
function exactColours(packed: Uint8ClampedArray, count: number, room: number) {
  const index = new Map<number, number>();
  for (let n = 0; n < count; n++) {
    const c = rgb24(packed, n * 4);
    if (index.has(c)) continue;
    if (index.size === room) return null;
    index.set(c, index.size);
  }
  const palette = new Uint8Array(768);
  for (const [c, k] of index) palette.set([c >> 16, (c >> 8) & 255, c & 255], k * 3);
  return { palette, index, used: index.size };
}

/** True when the frame pixel at `i` needs drawing over what is shown. */
function differs(frame: Uint8ClampedArray, shown: Uint8ClampedArray, i: number, tolerance: number): boolean {
  if (frame[i + 3] === 0) return false;
  if (shown[i + 3] === 0) return true;
  return (
    Math.abs(frame[i] - shown[i]) > tolerance ||
    Math.abs(frame[i + 1] - shown[i + 1]) > tolerance ||
    Math.abs(frame[i + 2] - shown[i + 2]) > tolerance
  );
}

/**
 * One frame as GIF blocks, drawn over `shown`, which is updated to what a browser will show after it.
 * `wholeCanvas` widens the rectangle to the full picture, so disposal 2 can clear everything after it.
 */
function encodeFrame(
  frame: Uint8ClampedArray,
  shown: Uint8ClampedArray,
  width: number,
  height: number,
  delayMs: number,
  { colours, tolerance }: { colours: number; tolerance: number },
  clearAfter: boolean,
): Uint8Array[] {
  let left = width, top = height, right = -1, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!differs(frame, shown, (y * width + x) * 4, tolerance)) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  const nothing = right < 0;
  if (clearAfter) [left, top, right, bottom] = [0, 0, width - 1, height - 1];
  else if (nothing) [left, top, right, bottom] = [0, 0, 0, 0];
  const w = right - left + 1;
  const h = bottom - top + 1;

  // The changed pixels, packed, choose the palette.
  const changed = new Uint8Array(w * h);
  let count = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (differs(frame, shown, ((top + y) * width + left + x) * 4, tolerance)) {
        changed[y * w + x] = 1;
        count++;
      }
    }
  }
  const see = count < w * h;
  const packed = new Uint8ClampedArray(Math.max(1, count) * 4);
  for (let y = 0, n = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!changed[y * w + x]) continue;
      packed.set(frame.subarray(((top + y) * width + left + x) * 4, ((top + y) * width + left + x) * 4 + 4), n * 4);
      n++;
    }
  }
  const room = Math.min(256, colours) - (see ? 1 : 0);
  const exact = exactColours(packed, count, room);
  const { palette, lookup, used } = exact
    ? { ...exact, lookup: null }
    : quantise({ data: packed, width: count, height: 1 }, room);
  const indexOf = (i: number) => (exact ? exact.index.get(rgb24(frame, i))! : lookup![key15(frame, i)]);
  const transparent = see ? used : -1;
  const entries = Math.max(2, used + (see ? 1 : 0));
  const bits = Math.max(1, Math.ceil(Math.log2(entries)));

  const indices = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      const i = ((top + y) * width + left + x) * 4;
      if (!changed[p]) {
        indices[p] = transparent;
        continue;
      }
      const c = indexOf(i);
      indices[p] = c;
      shown[i] = palette[c * 3];
      shown[i + 1] = palette[c * 3 + 1];
      shown[i + 2] = palette[c * 3 + 2];
      shown[i + 3] = 255;
    }
  }
  if (clearAfter) shown.fill(0);

  const table = new Uint8Array(3 << bits);
  table.set(palette.subarray(0, Math.min(used, 1 << bits) * 3));
  const disposal = clearAfter ? 2 : 1;
  return [
    Uint8Array.from([
      0x21, 0xf9, 4, (disposal << 2) | (see ? 1 : 0),
      ...u16(Math.min(65535, Math.max(2, Math.round(delayMs / 10)))),
      see ? transparent : 0, 0,
    ]),
    Uint8Array.from([0x2c, ...u16(left), ...u16(top), ...u16(w), ...u16(h), 0x80 | (bits - 1)]),
    table,
    lzw(indices, Math.max(2, bits)),
  ];
}

/** Any pixel solid in `before` that must turn see-through in `after`. */
function needsClear(before: Uint8ClampedArray, after: Uint8ClampedArray): boolean {
  for (let i = 3; i < after.length; i += 4) if (after[i] === 0 && before[i] !== 0) return true;
  return false;
}

function sameWithin(a: Uint8ClampedArray, b: Uint8ClampedArray, tolerance: number): boolean {
  for (let i = 0; i < a.length; i += 4) {
    if ((a[i + 3] === 0) !== (b[i + 3] === 0)) return false;
    if (a[i + 3] !== 0 && differs(a, b, i, tolerance)) return false;
  }
  return true;
}

export type Frame = { rgba: Uint8ClampedArray; delayMs: number; read?: number };

/** Frames of one size as an optimised GIF. `loops` null writes no loop block, so it plays once. */
export async function packFrames(
  frames: Iterable<Frame>,
  size: { width: number; height: number },
  settings: Pick<CompressGifSettings, "strength" | "dropFrames"> & { from?: { width: number; height: number } },
  loops: number | null,
  onProgress: (ratio: number) => void = () => {},
  breathe: () => Promise<void> = async () => {},
): Promise<CompressedGif> {
  const { width, height } = size;
  const from = settings.from ?? size;
  const shrink = from.width !== width || from.height !== height;
  const level = STRENGTH[settings.strength];

  const parts: Uint8Array[] = [
    Uint8Array.from([...[..."GIF89a"].map((c) => c.charCodeAt(0)), ...u16(width), ...u16(height), 0, 0, 0]),
  ];
  if (loops !== null) {
    parts.push(Uint8Array.from([0x21, 0xff, 11, ...[..."NETSCAPE2.0"].map((c) => c.charCodeAt(0)), 3, 1, ...u16(loops), 0]));
  }

  const shown = new Uint8ClampedArray(width * height * 4);
  let pending: { rgba: Uint8ClampedArray; delayMs: number } | null = null;
  let framesIn = 0;
  let framesOut = 0;
  const flush = (next: Uint8ClampedArray | null) => {
    if (!pending) return;
    parts.push(...encodeFrame(pending.rgba, shown, width, height, pending.delayMs, level, next ? needsClear(pending.rgba, next) : false));
    framesOut++;
  };

  for (const frame of frames) {
    const index = framesIn++;
    if (pending && settings.dropFrames && index % 2 === 1) {
      pending.delayMs += frame.delayMs;
      continue;
    }
    const rgba = shrink ? resizeRgba(frame.rgba, from.width, from.height, width, height) : frame.rgba.slice();
    // A frame that looks the same as the one before only adds to its time.
    if (pending && sameWithin(pending.rgba, rgba, level.tolerance)) {
      pending.delayMs += frame.delayMs;
      continue;
    }
    flush(rgba);
    pending = { rgba, delayMs: frame.delayMs };
    if (frame.read !== undefined) onProgress(Math.min(0.99, frame.read));
    await breathe();
  }
  if (framesIn === 0) throw new Error("has no pictures in it, or it is damaged");
  flush(null);
  parts.push(Uint8Array.from([0x3b]));

  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  onProgress(1);
  return { bytes: out, width, height, framesIn, framesOut };
}

export function compressGif(
  bytes: Uint8Array,
  settings: CompressGifSettings,
  onProgress?: (ratio: number) => void,
  breathe?: () => Promise<void>,
): Promise<CompressedGif> {
  const source = gifSize(bytes);
  const ratio = Math.min(100, Math.max(1, settings.scale)) / 100;
  const size = {
    width: Math.max(1, Math.round(source.width * ratio)),
    height: Math.max(1, Math.round(source.height * ratio)),
  };
  return packFrames(gifPictures(bytes), size, { ...settings, from: source }, gifLoops(bytes), onProgress, breathe);
}
