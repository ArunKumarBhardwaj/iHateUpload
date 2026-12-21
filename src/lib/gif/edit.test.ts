import { describe, expect, test } from "bun:test";

import { gifWriter } from "@/lib/image-tools/gif";

import { gifLoops, growRgba, type Frame } from "./compress";
import { gifPictures } from "./decode";
import { editGif, MIN_DELAY, resizedTo, retime, reverse } from "./edit";

const W = 40;
const H = 20;

/** Frame f is one solid colour, so every frame can be told apart after a round trip. */
const colour = (f: number) => [(f * 50) % 256, 255 - ((f * 30) % 256), 100];
function solid(f: number, w = W, h = H): Uint8ClampedArray<ArrayBuffer> {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) d.set([...colour(f), 255], p * 4);
  return d;
}

async function gif(count: number, delayMs: number) {
  const writer = gifWriter({ width: W, height: H, delayMs, loop: true });
  for (let f = 0; f < count; f++) writer.add({ data: solid(f), width: W, height: H } as never);
  return new Uint8Array(await writer.finish().arrayBuffer());
}

function played(bytes: Uint8Array) {
  const out: { first: number[]; delayMs: number; width: number }[] = [];
  for (const p of gifPictures(bytes)) out.push({ first: [...p.rgba.subarray(0, 3)], delayMs: p.delayMs, width: p.width });
  return out;
}

const frames = (delays: number[]): Frame[] => delays.map((delayMs, f) => ({ rgba: solid(f, 1, 1), delayMs }));

describe("speed", () => {
  test("twice as fast halves every delay and keeps every frame", () => {
    expect([...retime(frames([100, 100, 60]), 2)].map((f) => f.delayMs)).toEqual([50, 50, 30]);
  });

  test("too fast for browsers: frames merge, total time stays right", () => {
    const out = [...retime(frames(Array(12).fill(30)), 3)];
    expect(out.every((f) => f.delayMs >= MIN_DELAY)).toBe(true);
    expect(out.reduce((s, f) => s + f.delayMs, 0)).toBe(120);
    expect(out.length).toBe(6);
  });

  test("rounding to 10 ms steps does not drift over a long GIF", () => {
    const out = [...retime(frames(Array(30).fill(100)), 3)];
    expect(out.reduce((s, f) => s + f.delayMs, 0)).toBe(1000);
    expect(out.every((f) => f.delayMs % 10 === 0)).toBe(true);
  });

  test("slower plays every frame longer, end to end", async () => {
    const out = await editGif(await gif(4, 100), { kind: "speed", speed: 0.5 });
    expect(played(out.bytes).map((f) => f.delayMs)).toEqual([200, 200, 200, 200]);
    expect(played(out.bytes).map((f) => f.first)).toEqual([0, 1, 2, 3].map(colour));
  });
});

describe("reverse", () => {
  test("backwards, and boomerang does not show the turning frames twice", () => {
    const ids = (list: Frame[]) => list.map((f) => f.delayMs);
    expect(ids(reverse(frames([1, 2, 3, 4]), false))).toEqual([4, 3, 2, 1]);
    expect(ids(reverse(frames([1, 2, 3, 4]), true))).toEqual([1, 2, 3, 4, 3, 2]);
  });

  test("a reversed GIF plays its frames last to first, looping as before", async () => {
    const source = await gif(5, 80);
    const out = await editGif(source, { kind: "reverse", boomerang: false });
    expect(played(out.bytes).map((f) => f.first)).toEqual([4, 3, 2, 1, 0].map(colour));
    expect(gifLoops(out.bytes)).toBe(gifLoops(source));
  });
});

describe("resize", () => {
  test("keeps the shape", () => {
    expect(resizedTo({ width: 400, height: 300 }, 200)).toEqual({ width: 200, height: 150 });
    expect(resizedTo({ width: 3, height: 1000 }, 1)).toEqual({ width: 1, height: 333 });
  });

  test("smaller and larger GIFs keep every frame and colour", async () => {
    for (const width of [20, 80]) {
      const out = await editGif(await gif(3, 100), { kind: "resize", ...resizedTo({ width: W, height: H }, width) });
      const after = played(out.bytes);
      expect(after.map((f) => f.width)).toEqual([width, width, width]);
      expect(after.map((f) => f.first)).toEqual([0, 1, 2].map(colour));
    }
  });

  test("enlarging copies pixels, so hard edges stay hard", () => {
    const src = Uint8ClampedArray.from([0, 0, 0, 255, 255, 255, 255, 255]);
    const out = growRgba(src, 2, 1, 4, 1);
    expect([...out]).toEqual([0, 0, 0, 255, 0, 0, 0, 255, 255, 255, 255, 255, 255, 255, 255, 255]);
  });
});
