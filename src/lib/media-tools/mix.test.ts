import { describe, expect, test } from "bun:test";

import type { Piece, Stream } from "./dsp";
import { fit, mix, plan, stereo, padded } from "./mix";

/** A ramp 1, 2, 3 … in uneven pieces, like a decoder hands them out. */
async function* ramp(frames: number, channels = 1, sizes = [700, 300, 1024]): AsyncGenerator<Piece> {
  let at = 0;
  for (let k = 0; at < frames; k++) {
    const n = Math.min(sizes[k % sizes.length], frames - at);
    yield Array.from({ length: channels }, (_, c) => Float32Array.from({ length: n }, (_, i) => (at + i + 1) / 1e6 + c));
    at += n;
  }
}

async function all(s: Stream): Promise<Float32Array[]> {
  const out: number[][] = [];
  for await (const p of s) p.forEach((c, k) => (out[k] ??= []).push(...c));
  return out.map((c) => Float32Array.from(c));
}

describe("music fitted to the video", () => {
  test("a short song loops to the exact length", async () => {
    const [left] = await all(fit(() => ramp(1000), 2500, { loop: true, fade: 0 }));
    expect(left.length).toBe(2500);
    expect(left[999]).toBeCloseTo(1000 / 1e6, 9);
    expect(left[1000]).toBeCloseTo(1 / 1e6, 9);
    expect(left[2499]).toBeCloseTo(500 / 1e6, 9);
  });

  test("without looping a short song just ends", async () => {
    const [left] = await all(fit(() => ramp(1000), 2500, { loop: false, fade: 0 }));
    expect(left.length).toBe(1000);
  });

  test("a long song is cut and fades to silence", async () => {
    const [left] = await all(fit(() => ramp(5000), 3000, { loop: true, fade: 1000 }));
    expect(left.length).toBe(3000);
    expect(left[1999]).toBeCloseTo(2000 / 1e6, 9);
    expect(left[2500]).toBeCloseTo((2501 / 1e6) * (500 / 1000), 9);
    expect(left[2999]).toBeCloseTo((3000 / 1e6) * (1 / 1000), 12);
  });

  test("an empty song never loops forever", async () => {
    const out = await all(fit(() => ramp(0), 2000, { loop: true, fade: 0 }));
    expect(out.length).toBe(0);
  });

  test("the note's numbers", () => {
    expect(plan(60, 25, true)).toEqual({ plays: 1, cut: true, short: false });
    expect(plan(10, 25, true)).toEqual({ plays: 3, cut: true, short: false });
    expect(plan(10, 30, true)).toEqual({ plays: 3, cut: false, short: false });
    expect(plan(10, 25, false)).toEqual({ plays: 1, cut: false, short: true });
  });
});

describe("mixing", () => {
  test("adds the music under the original, frame for frame", async () => {
    const [l, r] = await all(mix(ramp(3000, 2), ramp(3000, 2, [512]), 0.5, 1024));
    expect(l.length).toBe(3000);
    expect(l[2047]).toBeCloseTo((2048 / 1e6) * 1.5, 7);
    // Channel 1 is the ramp plus 1, so the sum clips at full level.
    expect(r[10]).toBe(1);
  });

  test("whichever ends first, the other carries on", async () => {
    const [l] = await all(mix(ramp(1500), ramp(4000), 1, 1024));
    expect(l.length).toBe(4000);
    expect(l[3999]).toBeCloseTo(4000 / 1e6, 9);
    expect(l[100]).toBeCloseTo((101 / 1e6) * 2, 9);
  });

  test("mono becomes the same sound on both sides", async () => {
    const [l, r] = await all(stereo(ramp(10)));
    expect(r).toEqual(l);
    const many = await all(stereo(ramp(10, 6)));
    expect(many.length).toBe(2);
  });
});

test("a clip's sound is exactly as long as its pictures", async () => {
  const run = async (given: number, total: number) => {
    const source = (async function* () {
      if (given) yield [new Float32Array(given).fill(0.5), new Float32Array(given).fill(0.25)];
    })();
    const left: number[] = [];
    for await (const piece of padded(source, total, 3)) {
      expect(piece.length).toBe(2);
      left.push(...piece[0]);
    }
    return left;
  };
  expect(await run(2, 7)).toEqual([0.5, 0.5, 0, 0, 0, 0, 0]);
  expect(await run(9, 4)).toEqual([0.5, 0.5, 0.5, 0.5]);
  expect(await run(0, 4)).toEqual([0, 0, 0, 0]);
});
