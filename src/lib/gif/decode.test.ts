import { describe, expect, test } from "bun:test";

import { gifWriter, lzw } from "@/lib/image-tools/gif";

import { gifPictures, gifSize } from "./decode";

type Frame = {
  left?: number;
  top?: number;
  w: number;
  h: number;
  /** Palette indices in natural row order. */
  indices: number[];
  transparent?: number;
  disposal?: number;
  delay?: number;
  interlace?: boolean;
};

const u16 = (n: number) => [n & 255, n >> 8];
/** Index i is the colour (i, 255 - i, 7): easy to read back. */
const PALETTE = Array.from({ length: 256 }, (_, i) => [i, 255 - i, 7]).flat();
const colour = (i: number) => [i, 255 - i, 7, 255];

/** A GIF with a global palette and any mix of partial, transparent, disposed and interlaced frames. */
function gif(width: number, height: number, frames: Frame[]): Uint8Array {
  const out: number[] = [...[..."GIF89a"].map((c) => c.charCodeAt(0)), ...u16(width), ...u16(height), 0xf7, 0, 0, ...PALETTE];
  for (const f of frames) {
    const t = f.transparent ?? -1;
    out.push(0x21, 0xf9, 4, ((f.disposal ?? 0) << 2) | (t >= 0 ? 1 : 0), ...u16(f.delay ?? 10), Math.max(t, 0), 0);
    out.push(0x2c, ...u16(f.left ?? 0), ...u16(f.top ?? 0), ...u16(f.w), ...u16(f.h), f.interlace ? 0x40 : 0);
    let rows = Array.from({ length: f.h }, (_, y) => y);
    if (f.interlace) rows = [[0, 8], [4, 8], [2, 4], [1, 2]].flatMap(([s, step]) => rows.filter((y) => y >= s && (y - s) % step === 0));
    const ordered = rows.flatMap((y) => f.indices.slice(y * f.w, (y + 1) * f.w));
    out.push(...lzw(Uint8Array.from(ordered)));
  }
  out.push(0x3b);
  return Uint8Array.from(out);
}

/** Copies each picture as it comes: the reader reuses one buffer for the whole animation. */
function frames(bytes: Uint8Array) {
  const out: { px: number[]; delayMs: number }[] = [];
  for (const p of gifPictures(bytes)) out.push({ px: [...p.rgba], delayMs: p.delayMs });
  return out;
}
const pixel = (px: number[], width: number, x: number, y: number) => px.slice((y * width + x) * 4, (y * width + x) * 4 + 4);

describe("gifPictures", () => {
  test("frames from our own GIF writer come back pixel for pixel", () => {
    const w = 8;
    const h = 6;
    const writer = gifWriter({ width: w, height: h, delayMs: 250, loop: true });
    const sources = [0, 1, 2].map((k) => {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < w * h; i++) data.set([k * 80, (i * 8) % 256, 255 - k * 40, 255], i * 4);
      return { width: w, height: h, data };
    });
    for (const s of sources) writer.add(s);
    return writer.finish().arrayBuffer().then((buf) => {
      const got = frames(new Uint8Array(buf));
      expect(got.map((f) => f.delayMs)).toEqual([250, 250, 250]);
      expect(got.map((f) => f.px)).toEqual(sources.map((s) => [...s.data]));
    });
  });

  test("a partial frame draws over the last one and its transparent pixels let it show", () => {
    const got = frames(
      gif(3, 3, [
        { w: 3, h: 3, indices: Array(9).fill(10) },
        { left: 1, top: 1, w: 2, h: 2, indices: [20, 99, 20, 20], transparent: 99 },
      ]),
    );
    expect(pixel(got[1].px, 3, 0, 0)).toEqual(colour(10));
    expect(pixel(got[1].px, 3, 1, 1)).toEqual(colour(20));
    expect(pixel(got[1].px, 3, 2, 1)).toEqual(colour(10));
    expect(pixel(got[1].px, 3, 2, 2)).toEqual(colour(20));
  });

  test("disposal 2 clears the frame's area and disposal 3 puts back what was under it", () => {
    const base = { w: 2, h: 1, indices: [1, 1] };
    const cleared = frames(gif(2, 1, [base, { w: 1, h: 1, indices: [5], disposal: 2 }, { left: 1, w: 1, h: 1, indices: [6] }]));
    expect(cleared[2].px).toEqual([0, 0, 0, 0, ...colour(6)]);
    const restored = frames(gif(2, 1, [base, { w: 1, h: 1, indices: [5], disposal: 3 }, { left: 1, w: 1, h: 1, indices: [6] }]));
    expect(restored[1].px).toEqual([...colour(5), ...colour(1)]);
    expect(restored[2].px).toEqual([...colour(1), ...colour(6)]);
  });

  test("interlaced rows land in their places", () => {
    const h = 11;
    const indices = Array.from({ length: h }, (_, y) => y * 3);
    const got = frames(gif(1, h, [{ w: 1, h, indices, interlace: true }]));
    expect(Array.from({ length: h }, (_, y) => pixel(got[0].px, 1, 0, y)[0])).toEqual(indices);
  });

  test("delays play as browsers play them", () => {
    const one = { w: 1, h: 1, indices: [0] };
    expect(frames(gif(1, 1, [{ ...one, delay: 0 }, { ...one, delay: 1 }, { ...one, delay: 2 }, { ...one, delay: 50 }])).map((f) => f.delayMs)).toEqual([100, 100, 20, 500]);
  });

  test("a big noisy frame fills the code table and still decodes exactly", () => {
    const w = 200;
    const h = 150;
    let s = 99;
    const indices = Array.from({ length: w * h }, () => ((s = (s * 1103515245 + 12345) >>> 0), s >>> 24));
    const got = frames(gif(w, h, [{ w, h, indices }]));
    expect(got[0].px).toEqual(indices.flatMap(colour));
  });

  test("a cut-off file keeps the frames before the damage", () => {
    const one = { w: 4, h: 4, indices: Array(16).fill(3) };
    const whole = gif(4, 4, [one, one, one]);
    expect(frames(whole.slice(0, whole.length - 12)).length).toBe(2);
    expect(() => gifSize(new TextEncoder().encode("not a gif at all"))).toThrow("is not a GIF");
  });
});

describe("videoSize", () => {
  test("small GIFs grow by whole steps, big ones shrink, and both sides come out even", async () => {
    const { videoSize } = await import("./video-size");
    expect(videoSize(100, 50)).toEqual({ width: 400, height: 200, sharp: true });
    expect(videoSize(480, 271)).toEqual({ width: 480, height: 272, sharp: true });
    expect(videoSize(3840, 2160)).toEqual({ width: 1920, height: 1080, sharp: false });
    expect(videoSize(1, 1)).toEqual({ width: 480, height: 480, sharp: true });
  });
});
