import { describe, expect, test } from "bun:test";

import { gifWriter } from "@/lib/image-tools/gif";

import { gifLoops, growRgba, packFrames, type Frame } from "./compress";
import { gifPictures } from "./decode";
import { cropRgba, editGif, MIN_DELAY, resizedTo, retime, reverse, turnRgba, type Flip, type Turn } from "./edit";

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

describe("turn and flip", () => {
  // a b c
  // d e f    each pixel's red value is its letter, so a picture reads as letters.
  const letters = "abcdef";
  const picture = () => {
    const d = new Uint8ClampedArray(6 * 4);
    for (let i = 0; i < 6; i++) d.set([letters.charCodeAt(i), 0, 0, 255], i * 4);
    return d;
  };
  const read = (degrees: Turn, flip: Flip) => {
    const t = turnRgba(picture(), 3, 2, degrees, flip);
    const rows: string[] = [];
    for (let y = 0; y < t.height; y++) {
      let row = "";
      for (let x = 0; x < t.width; x++) row += String.fromCharCode(t.rgba[(y * t.width + x) * 4]);
      rows.push(row);
    }
    return rows.join(" ");
  };

  test("turns clockwise, and a quarter turn swaps width and height", () => {
    expect(read(0, "none")).toBe("abc def");
    expect(read(90, "none")).toBe("da eb fc");
    expect(read(180, "none")).toBe("fed cba");
    expect(read(270, "none")).toBe("cf be ad");
  });

  test("mirror swaps left and right, upside-down swaps top and bottom, then the turn applies", () => {
    expect(read(0, "mirror")).toBe("cba fed");
    expect(read(0, "upside-down")).toBe("def abc");
    expect(read(90, "mirror")).toBe("fc eb da");
  });

  test("a whole GIF turns with its timing, frame count and loop kept", async () => {
    // Left half one colour, right half another, so the turn can be seen.
    const writer = gifWriter({ width: W, height: H, delayMs: 70, loop: true });
    for (let f = 0; f < 3; f++) {
      const d = new Uint8ClampedArray(W * H * 4);
      for (let p = 0; p < W * H; p++) d.set(p % W < W / 2 ? [255, 0, 0, 255] : [0, f * 100, 255, 255], p * 4);
      writer.add({ data: d, width: W, height: H } as never);
    }
    const bytes = new Uint8Array(await writer.finish().arrayBuffer());
    const made = await editGif(bytes, { kind: "turn", degrees: 90, flip: "none" });
    expect([made.width, made.height]).toEqual([H, W]);
    // The decoder reuses one buffer, so read each frame as it comes.
    const out: { delayMs: number; top: number[]; bottom: number[] }[] = [];
    for (const p of gifPictures(made.bytes)) out.push({ delayMs: p.delayMs, top: [...p.rgba.subarray(0, 3)], bottom: [...p.rgba.subarray(p.rgba.length - 4, p.rgba.length - 1)] });
    // A turn to the right puts the left half on top.
    expect(out.map((f) => f.delayMs)).toEqual([70, 70, 70]);
    expect(out[0].top).toEqual([255, 0, 0]);
    expect(out.map((f) => f.bottom)).toEqual([[0, 0, 255], [0, 100, 255], [0, 200, 255]]);
    expect(gifLoops(made.bytes)).toBe(gifLoops(bytes));
  });
});

describe("crop", () => {
  test("keeps the pixels inside the area, row by row", () => {
    // A 4 x 3 picture where each pixel's red is its index.
    const d = new Uint8ClampedArray(4 * 3 * 4);
    for (let p = 0; p < 12; p++) d.set([p, 0, 0, 255], p * 4);
    const out = cropRgba(d, 4, { left: 1, top: 1, width: 2, height: 2 });
    expect([out[0], out[4], out[8], out[12]]).toEqual([5, 6, 9, 10]);
    expect(out.length).toBe(16);
  });

  test("a whole GIF is cut to the area with its timing and loop kept", async () => {
    // Red everywhere but a block whose blue changes per frame. The crop is exactly that block.
    const area = { left: 13, top: 5, width: 11, height: 7 };
    const writer = gifWriter({ width: W, height: H, delayMs: 70, loop: true });
    for (let f = 0; f < 3; f++) {
      const d = new Uint8ClampedArray(W * H * 4);
      for (let p = 0; p < W * H; p++) {
        const x = p % W, y = Math.floor(p / W);
        const inside = x >= 13 && x < 24 && y >= 5 && y < 12;
        d.set(inside ? [0, f * 100, 255, 255] : [255, 0, 0, 255], p * 4);
      }
      writer.add({ data: d, width: W, height: H } as never);
    }
    const bytes = new Uint8Array(await writer.finish().arrayBuffer());
    const made = await editGif(bytes, { kind: "crop", ...area });
    expect([made.width, made.height]).toEqual([11, 7]);
    let f = 0;
    for (const p of gifPictures(made.bytes)) {
      expect(p.delayMs).toBe(70);
      const off = [];
      for (let i = 0; i < p.rgba.length; i += 4) if (p.rgba[i] !== 0 || p.rgba[i + 1] !== f * 100 || p.rgba[i + 2] !== 255) off.push(i / 4);
      expect(off).toEqual([]);
      f++;
    }
    expect(f).toBe(3);
    expect(gifLoops(made.bytes)).toBe(gifLoops(bytes));
  });

  test("see-through pixels stay see-through", async () => {
    // A clear picture with one solid column, which moves right by a pixel per frame.
    const frames = [0, 1].map((f) => {
      const d = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) d.set([0, 200, 0, 255], (y * W + 10 + f) * 4);
      return { rgba: d, delayMs: 50 };
    });
    const packed = await packFrames(frames, { width: W, height: H }, { strength: "light", dropFrames: false }, 0);
    const made = await editGif(packed.bytes, { kind: "crop", left: 10, top: 0, width: 3, height: H });
    const seen: number[][] = [];
    for (const p of gifPictures(made.bytes)) seen.push([p.rgba[3], p.rgba[7], p.rgba[11]]);
    expect(seen).toEqual([[255, 0, 0], [0, 255, 0]]);
  });
});
