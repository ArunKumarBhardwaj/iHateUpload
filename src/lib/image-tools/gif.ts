/** Animated GIF writer: 256 median-cut colours per frame, LZW packed. */

import type { Raster } from "./pixels";

export type GifFrame = Raster;

/** 15-bit colour, the resolution the palette is chosen at. */
const key15 = (r: number, g: number, b: number) => ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);

type Entry = { key: number; n: number; r: number; g: number; b: number };
const CHANNELS = ["r", "g", "b"] as const;

/** Colours of a frame and, for each 15-bit colour in it, which one to use. */
export function quantise(frame: GifFrame, limit = 256) {
  const bins = new Map<number, Entry>();
  for (let i = 0; i < frame.data.length; i += 4) {
    const r = frame.data[i];
    const g = frame.data[i + 1];
    const b = frame.data[i + 2];
    const key = key15(r, g, b);
    const bin = bins.get(key);
    if (bin) {
      bin.n++;
      bin.r += r;
      bin.g += g;
      bin.b += b;
    } else bins.set(key, { key, n: 1, r, g, b });
  }
  const entries = [...bins.values()].map((e) => ({ ...e, r: e.r / e.n, g: e.g / e.n, b: e.b / e.n }));

  const measure = (items: Entry[]) => {
    let widest: (typeof CHANNELS)[number] = "r";
    let range = -1;
    for (const c of CHANNELS) {
      let low = 255;
      let high = 0;
      for (const item of items) {
        if (item[c] < low) low = item[c];
        if (item[c] > high) high = item[c];
      }
      if (high - low > range) {
        range = high - low;
        widest = c;
      }
    }
    const n = items.reduce((sum, item) => sum + item.n, 0);
    return { items, widest, score: items.length > 1 ? range * Math.sqrt(n) : -1 };
  };

  const boxes = [measure(entries)];
  while (boxes.length < limit) {
    let pick = -1;
    boxes.forEach((box, i) => {
      if (box.score > 0 && (pick < 0 || box.score > boxes[pick].score)) pick = i;
    });
    if (pick < 0) break;
    const { items, widest } = boxes[pick];
    items.sort((a, b) => a[widest] - b[widest]);
    const half = items.reduce((sum, item) => sum + item.n, 0) / 2;
    let cut = 0;
    for (let run = 0; cut < items.length - 1; cut++) {
      run += items[cut].n;
      if (run >= half) break;
    }
    const at = Math.min(Math.max(cut + 1, 1), items.length - 1);
    boxes.splice(pick, 1, measure(items.slice(0, at)), measure(items.slice(at)));
  }

  const palette = new Uint8Array(256 * 3);
  const lookup = new Uint8Array(32768);
  boxes.forEach(({ items }, index) => {
    let n = 0;
    const sum = { r: 0, g: 0, b: 0 };
    for (const item of items) {
      n += item.n;
      for (const c of CHANNELS) sum[c] += item[c] * item.n;
      lookup[item.key] = index;
    }
    CHANNELS.forEach((c, k) => {
      palette[index * 3 + k] = Math.round(sum[c] / Math.max(1, n));
    });
  });
  return { palette, lookup, used: boxes.length };
}

/**
 * Variable-width LZW as GIF stores it, cut into blocks of 255 bytes. `minCode` is the bits per
 * palette index (2 to 8): a 16-colour frame packs with 4.
 */
export function lzw(indices: Uint8Array, minCode = 8): Uint8Array {
  const CLEAR = 1 << minCode;
  const END = CLEAR + 1;
  const out: number[] = [minCode];
  let block: number[] = [];
  let bits = 0;
  let held = 0;
  const flush = () => {
    if (block.length) {
      out.push(block.length);
      for (const byte of block) out.push(byte);
      block = [];
    }
  };
  const emit = (code: number, width: number) => {
    bits |= code << held;
    held += width;
    while (held >= 8) {
      block.push(bits & 255);
      bits >>>= 8;
      held -= 8;
      if (block.length === 255) flush();
    }
  };

  let table = new Map<number, number>();
  let next = END + 1;
  let width = minCode + 1;
  emit(CLEAR, width);
  let prefix = indices[0] ?? 0;
  for (let i = 1; i < indices.length; i++) {
    const key = (prefix << 8) | indices[i];
    const known = table.get(key);
    if (known !== undefined) {
      prefix = known;
      continue;
    }
    emit(prefix, width);
    if (next < 4096) {
      table.set(key, next);
      // The reader is one entry behind, so the width grows one code later than the table.
      if (next === 1 << width) width++;
      next++;
    } else {
      emit(CLEAR, width);
      table = new Map();
      next = END + 1;
      width = minCode + 1;
    }
    prefix = indices[i];
  }
  emit(prefix, width);
  emit(END, width);
  if (held > 0) block.push(bits & 255);
  flush();
  out.push(0);
  return Uint8Array.from(out);
}

const u16 = (n: number) => [n & 255, (n >> 8) & 255];

export type GifSettings = { width: number; height: number; delayMs: number; loop: boolean };

/** Frames are added one at a time, so the caller can let the page breathe in between. */
export function gifWriter({ width, height, delayMs, loop }: GifSettings) {
  const parts: Uint8Array[] = [
    Uint8Array.from([
      ...[..."GIF89a"].map((c) => c.charCodeAt(0)),
      ...u16(width),
      ...u16(height),
      0x70,
      0,
      0,
    ]),
  ];
  if (loop) {
    parts.push(
      Uint8Array.from([0x21, 0xff, 11, ...[..."NETSCAPE2.0"].map((c) => c.charCodeAt(0)), 3, 1, 0, 0, 0]),
    );
  }
  return {
    add(frame: GifFrame) {
      if (frame.width !== width || frame.height !== height) throw new Error("GIF frames must share one size.");
      const { palette, lookup } = quantise(frame);
      const indices = new Uint8Array(width * height);
      for (let p = 0, i = 0; p < indices.length; p++, i += 4) {
        indices[p] = lookup[key15(frame.data[i], frame.data[i + 1], frame.data[i + 2])];
      }
      parts.push(
        Uint8Array.from([0x21, 0xf9, 4, 0x04, ...u16(Math.max(2, Math.round(delayMs / 10))), 0, 0]),
        Uint8Array.from([0x2c, 0, 0, 0, 0, ...u16(width), ...u16(height), 0x87]),
        palette,
        lzw(indices),
      );
    },
    finish(): Blob {
      return new Blob([...parts, Uint8Array.from([0x3b])] as BlobPart[], { type: "image/gif" });
    },
  };
}
