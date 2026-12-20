/**
 * Animated GIF reader. Each frame is drawn onto the whole picture the way browsers play it:
 * partial frames, transparency, the three disposal modes and interlacing. Damaged data ends the
 * animation at the last whole frame instead of failing it.
 */

export type GifPicture = {
  width: number;
  height: number;
  /** RGBA of the whole picture after this frame. Reused for the next frame: copy it to keep it. */
  rgba: Uint8ClampedArray<ArrayBuffer>;
  /** How long the frame shows, as browsers play it. */
  delayMs: number;
  /** Share of the file read so far, for a progress bar. */
  read: number;
};

/** Chrome, Firefox and Safari play a GIF delay of 10 ms or less at 100 ms. */
const playedDelay = (hundredths: number) => (hundredths <= 1 ? 100 : hundredths * 10);

class Reader {
  at = 0;
  constructor(readonly b: Uint8Array) {}
  u8() {
    if (this.at >= this.b.length) throw new RangeError("end of data");
    return this.b[this.at++];
  }
  u16() {
    return this.u8() | (this.u8() << 8);
  }
  bytes(n: number) {
    if (this.at + n > this.b.length) throw new RangeError("end of data");
    const out = this.b.subarray(this.at, this.at + n);
    this.at += n;
    return out;
  }
  /** Data sub-blocks, joined. */
  blocks(): Uint8Array {
    const parts: Uint8Array[] = [];
    let size = 0;
    for (let n = this.u8(); n > 0; n = this.u8()) {
      parts.push(this.bytes(n));
      size += n;
    }
    const out = new Uint8Array(size);
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  }
  skipBlocks() {
    for (let n = this.u8(); n > 0; n = this.u8()) this.bytes(n);
  }
}

/** GIF's variable-width LZW. Stops quietly at the end code or when the data runs out. */
export function lzwDecode(data: Uint8Array, minSize: number, count: number): Uint8Array {
  const out = new Uint8Array(count);
  const clear = 1 << minSize;
  const end = clear + 1;
  const prefix = new Int16Array(4096);
  const suffix = new Uint8Array(4096);
  const length = new Uint16Array(4096);
  const stack = new Uint8Array(4096);
  for (let i = 0; i < clear; i++) {
    suffix[i] = i;
    length[i] = 1;
  }
  let size = minSize + 1;
  let next = clear + 2;
  let previous = -1;
  let bits = 0;
  let held = 0;
  let written = 0;
  let pos = 0;
  while (written < count) {
    while (held < size && pos < data.length) {
      bits |= data[pos++] << held;
      held += 8;
    }
    if (held < size) break;
    const code = bits & ((1 << size) - 1);
    bits >>>= size;
    held -= size;
    if (code === clear) {
      size = minSize + 1;
      next = clear + 2;
      previous = -1;
      continue;
    }
    if (code === end) break;
    if (previous === -1) {
      if (code >= clear) break;
      out[written++] = code;
      previous = code;
      continue;
    }
    // A code not in the table yet is the previous string plus its own first byte.
    const known = code < next;
    if (!known && code !== next) break;
    const source = known ? code : previous;
    let first = source;
    while (first >= clear) first = prefix[first];
    if (next < 4096) {
      prefix[next] = previous;
      suffix[next] = first;
      length[next] = length[previous] + 1;
      next++;
      // The table is full at 4096: the code size stays at 12 until the next clear code.
      if (next === 1 << size && size < 12) size++;
    }
    // Strings are stored back to front: spell this one out, then copy what fits in the frame.
    let c = known ? code : next - 1;
    const len = length[c];
    for (let k = len - 1; k >= 0; k--) {
      stack[k] = suffix[c];
      c = prefix[c];
    }
    const n = Math.min(len, count - written);
    out.set(stack.subarray(0, n), written);
    written += n;
    previous = code;
  }
  return out;
}

/** Row order of an interlaced frame: every 8th from 0, every 8th from 4, every 4th from 2, every 2nd from 1. */
function interlacedRows(height: number): number[] {
  const rows: number[] = [];
  for (const [start, step] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = start; y < height; y += step) rows.push(y);
  return rows;
}

export function gifSize(bytes: Uint8Array): { width: number; height: number } {
  const sig = String.fromCharCode(...bytes.subarray(0, 6));
  if (sig !== "GIF87a" && sig !== "GIF89a") throw new Error("is not a GIF");
  const r = new Reader(bytes);
  r.at = 6;
  return { width: r.u16(), height: r.u16() };
}

export function* gifPictures(bytes: Uint8Array): Generator<GifPicture> {
  const { width, height } = gifSize(bytes);
  if (width === 0 || height === 0) throw new Error("has no picture size");
  const r = new Reader(bytes);
  r.at = 10;
  const flags = r.u8();
  r.u8(); // background colour: browsers show transparency instead, and so do we
  r.u8(); // pixel aspect ratio
  const global = flags & 0x80 ? r.bytes(3 * (2 << (flags & 7))) : null;
  const canvas = new Uint8ClampedArray(width * height * 4);
  let saved: Uint8ClampedArray | null = null;
  let gce = { disposal: 0, delay: 0, transparent: -1 };
  let undo: (() => void) | null = null;
  try {
    for (;;) {
      const block = r.u8();
      if (block === 0x3b) return;
      if (block === 0x21) {
        const label = r.u8();
        if (label === 0xf9) {
          const data = r.blocks();
          if (data.length >= 4) {
            gce = { disposal: (data[0] >> 2) & 7, delay: data[1] | (data[2] << 8), transparent: data[0] & 1 ? data[3] : -1 };
          }
        } else r.skipBlocks();
        continue;
      }
      if (block !== 0x2c) return;
      const left = r.u16();
      const top = r.u16();
      const w = r.u16();
      const h = r.u16();
      const f = r.u8();
      const palette = f & 0x80 ? r.bytes(3 * (2 << (f & 7))) : global;
      const minSize = r.u8();
      const data = r.blocks();
      if (minSize < 2 || minSize > 11) return;
      undo?.();
      undo = null;
      if (gce.disposal === 3) saved = canvas.slice();
      const indices = lzwDecode(data, minSize, w * h);
      const rows = f & 0x40 ? interlacedRows(h) : null;
      if (palette) {
        for (let row = 0; row < h; row++) {
          const y = top + (rows ? rows[row] : row);
          if (y >= height) continue;
          for (let x = 0; x < w; x++) {
            const px = left + x;
            if (px >= width) break;
            const index = indices[row * w + x];
            if (index === gce.transparent || index * 3 + 2 >= palette.length) continue;
            const o = (y * width + px) * 4;
            canvas[o] = palette[index * 3];
            canvas[o + 1] = palette[index * 3 + 1];
            canvas[o + 2] = palette[index * 3 + 2];
            canvas[o + 3] = 255;
          }
        }
      }
      yield { width, height, rgba: canvas, delayMs: playedDelay(gce.delay), read: r.at / bytes.length };
      // What this frame leaves behind is settled just before the next one is drawn.
      if (gce.disposal === 2) {
        undo = () => {
          for (let y = top; y < Math.min(height, top + h); y++) canvas.fill(0, (y * width + left) * 4, (y * width + Math.min(width, left + w)) * 4);
        };
      } else if (gce.disposal === 3 && saved) {
        const back = saved;
        undo = () => canvas.set(back);
      }
      gce = { disposal: 0, delay: 0, transparent: -1 };
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
}
