import { describe, expect, test } from "bun:test";

import { gifWriter, lzw } from "@/lib/image-tools/gif";

import { compressGif, gifLoops, packFrames, shrinkRgba } from "./compress";
import { gifPictures, lzwDecode } from "./decode";

const W = 48;
const H = 32;

/** A square sliding over a flat background: the kind of GIF that is mostly unchanged pixels. */
function sliding(count: number, background: number[] | null = [240, 240, 250]): Uint8ClampedArray<ArrayBuffer>[] {
  return Array.from({ length: count }, (_, f) => {
    const d = new Uint8ClampedArray(W * H * 4);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        const inSquare = x >= f * 3 && x < f * 3 + 10 && y >= 8 && y < 18;
        const c = inSquare ? [200, 30, 40] : background;
        if (!c) continue;
        d.set([...c, 255], i);
      }
    }
    return d;
  });
}

/** What a browser shows for each frame, copied out of the decoder's shared buffer. */
function played(bytes: Uint8Array) {
  // Copy as each frame arrives: the decoder draws the next one into the same buffer.
  const out: { rgba: Uint8ClampedArray; delayMs: number }[] = [];
  for (const p of gifPictures(bytes)) out.push({ rgba: p.rgba.slice(), delayMs: p.delayMs });
  return out;
}

async function plain(frames: Uint8ClampedArray[], delayMs = 100) {
  const writer = gifWriter({ width: W, height: H, delayMs, loop: true });
  for (const data of frames) writer.add({ data, width: W, height: H } as never);
  return new Uint8Array(await writer.finish().arrayBuffer());
}

describe("LZW at small code sizes", () => {
  test("every code size from 2 to 8 reads back", () => {
    for (let bits = 2; bits <= 8; bits++) {
      const values = Uint8Array.from({ length: 5000 }, (_, i) => (i * 7 + (i >> 5)) % (1 << bits));
      const packed = lzw(values, bits);
      expect(packed[0]).toBe(bits);
      const data: number[] = [];
      for (let at = 1; packed[at] !== 0; at += packed[at] + 1) data.push(...packed.subarray(at + 1, at + 1 + packed[at]));
      expect(lzwDecode(Uint8Array.from(data), bits, values.length)).toEqual(values);
    }
  });
});

describe("compress GIF", () => {
  test("light strength plays exactly the same pictures, smaller", async () => {
    const source = await plain(sliding(10));
    const out = await compressGif(source, { strength: "light", scale: 100, dropFrames: false });
    const before = played(source);
    const after = played(out.bytes);
    expect(after.length).toBe(before.length);
    after.forEach((frame, i) => {
      expect(frame.rgba).toEqual(before[i].rgba);
      expect(frame.delayMs).toBe(before[i].delayMs);
    });
    expect(out.bytes.length).toBeLessThan(source.length / 3);
  });

  test("see-through backgrounds stay see-through as things move", async () => {
    const frames = sliding(6, null).map((rgba) => ({ rgba, delayMs: 80 }));
    const out = await packFrames(frames, { width: W, height: H }, { strength: "light", dropFrames: false }, 0);
    const after = played(out.bytes);
    expect(after.length).toBe(6);
    after.forEach((frame, i) => expect(frame.rgba).toEqual(frames[i].rgba));
  });

  test("frames that look the same become one longer frame", async () => {
    const [a, b] = sliding(2);
    const frames = [a, a, a, b].map((rgba) => ({ rgba, delayMs: 100 }));
    const out = await packFrames(frames, { width: W, height: H }, { strength: "light", dropFrames: false }, 0);
    const after = played(out.bytes);
    expect(after.map((f) => f.delayMs)).toEqual([300, 100]);
    expect(out.framesIn).toBe(4);
    expect(out.framesOut).toBe(2);
  });

  test("dropping frames keeps the running time", async () => {
    const source = await plain(sliding(6), 50);
    const out = await compressGif(source, { strength: "light", scale: 100, dropFrames: true });
    const after = played(out.bytes);
    expect(after.length).toBe(3);
    expect(after.reduce((sum, f) => sum + f.delayMs, 0)).toBe(300);
    expect(after[1].rgba).toEqual(played(source)[2].rgba);
  });

  test("a smaller size halves both sides", async () => {
    const source = await plain(sliding(4));
    const out = await compressGif(source, { strength: "medium", scale: 50, dropFrames: false });
    expect([out.width, out.height]).toEqual([W / 2, H / 2]);
    const first = played(out.bytes)[0].rgba;
    // Top-left is plain background, still that colour after averaging.
    expect([...first.subarray(0, 4)]).toEqual([240, 240, 250, 255]);
  });

  test("stronger settings make noisy animations smaller", async () => {
    // A gradient with grain that shifts every frame: hard for GIF, like a filmed clip.
    const frames = Array.from({ length: 8 }, (_, f) => {
      const d = new Uint8ClampedArray(W * H * 4);
      for (let p = 0; p < W * H; p++) {
        const grain = ((p * 2654435761 + f * 40503) >>> 0) % 9;
        d.set([(p % W) * 5 + grain, ((p / W) | 0) * 7 + grain, 128 + grain, 255], p * 4);
      }
      return d;
    });
    const source = await plain(frames);
    const sizes = await Promise.all(
      (["light", "medium", "strong"] as const).map(async (strength) =>
        (await compressGif(source, { strength, scale: 100, dropFrames: false })).bytes.length,
      ),
    );
    expect(sizes[1]).toBeLessThan(sizes[0]);
    expect(sizes[2]).toBeLessThan(sizes[1]);
  });

  test("the loop count is kept, and a GIF that plays once still plays once", async () => {
    const source = await plain(sliding(3));
    expect(gifLoops(source)).toBe(0);
    expect(gifLoops((await compressGif(source, { strength: "light", scale: 100, dropFrames: false })).bytes)).toBe(0);
    const once = await packFrames(sliding(3).map((rgba) => ({ rgba, delayMs: 100 })), { width: W, height: H }, { strength: "light", dropFrames: false }, null);
    expect(gifLoops(once.bytes)).toBeNull();
  });

  test("a damaged file says so", async () => {
    await expect(compressGif(Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 4, 0, 4, 0, 0, 0, 0, 0x3b]), { strength: "light", scale: 100, dropFrames: false })).rejects.toThrow(/no pictures/);
  });
});

describe("shrinking pictures", () => {
  test("2×2 blocks average, and mostly see-through blocks stay see-through", () => {
    const src = new Uint8ClampedArray(4 * 2 * 4);
    // Left block: black and white, solid. Right block: one solid red pixel of four.
    src.set([0, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 255, 0, 0, 0, 0], 0);
    src.set([0, 0, 0, 255, 255, 255, 255, 255, 0, 0, 0, 0, 0, 0, 0, 0], 16);
    const out = shrinkRgba(src, 4, 2, 2, 1);
    expect([...out.subarray(0, 4)]).toEqual([128, 128, 128, 255]);
    expect(out[7]).toBe(0);
  });
});

describe("colours", () => {
  test("a frame with 255 close shades keeps every one of them", async () => {
    const width = 255;
    const rgba = new Uint8ClampedArray(width * 4 * 4);
    for (let p = 0; p < width * 4; p++) rgba.set([p % width, p % width, p % width, 255], p * 4);
    const out = await packFrames([{ rgba, delayMs: 100 }], { width, height: 4 }, { strength: "light", dropFrames: false }, 0);
    expect(played(out.bytes)[0].rgba).toEqual(rgba);
  });

  test("more colours than allowed still read back close", async () => {
    const width = 64;
    const rgba = new Uint8ClampedArray(width * width * 4);
    for (let p = 0; p < width * width; p++) rgba.set([(p % width) * 4, ((p / width) | 0) * 4, 100, 255], p * 4);
    const out = await packFrames([{ rgba, delayMs: 100 }], { width, height: width }, { strength: "strong", dropFrames: false }, 0);
    const back = played(out.bytes)[0].rgba;
    let worst = 0;
    for (let i = 0; i < rgba.length; i++) worst = Math.max(worst, Math.abs(back[i] - rgba[i]));
    expect(worst).toBeLessThan(48);
  });
});
