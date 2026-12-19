import { describe, expect, test } from "bun:test";

import { blocks, gain, peakOf, removeSilence, resample, stretch, type Piece, type Stream } from "./dsp";
import { MEDIA_DEFAULTS, cropRect, evenSize, formatTime, frameTimes, mediaOptionsReady, parseTime, shrinkTo, targetBitrate } from "./settings";

const RATE = 8000;
const tone = (seconds: number, hz = 440, level = 0.5) =>
  Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => level * Math.sin((2 * Math.PI * hz * i) / RATE));

/** Uneven pieces, as decoders hand them out. */
async function* stream(data: Float32Array, size = 777): Stream & AsyncGenerator<Piece> {
  for (let i = 0; i < data.length; i += size) yield [data.subarray(i, i + size)];
}
async function collect(source: Stream) {
  const parts: Float32Array[] = [];
  for await (const piece of source) parts.push(piece[0].slice());
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
const join = (...parts: Float32Array[]) => Float32Array.from(parts.flatMap((p) => [...p]));
/** Upward zero crossings per second: the pitch of a pure tone. */
const pitch = (d: Float32Array) => {
  let n = 0;
  for (let i = 1; i < d.length; i++) if (d[i - 1] < 0 && d[i] >= 0) n++;
  return n / (d.length / RATE);
};

describe("sound effects", () => {
  test("blocks keep every sample in order", async () => {
    const data = tone(0.5);
    const sizes: number[] = [];
    for await (const b of blocks(stream(data), 1000)) sizes.push(b[0].length);
    expect(sizes).toEqual([1000, 1000, 1000, 1000]);
    expect(await collect(blocks(stream(data), 1024))).toEqual(data);
  });

  test("gain scales, fades reach silence at both ends, and nothing goes past full level", async () => {
    const flat = new Float32Array(RATE).fill(0.5);
    const out = await collect(gain(stream(flat), { gain: 1.5, fadeIn: 800, fadeOut: 800, total: RATE }));
    expect(out[0]).toBe(0);
    expect(out[400]).toBeCloseTo(0.375, 3);
    expect(out[4000]).toBeCloseTo(0.75, 5);
    expect(out[RATE - 1]).toBeLessThan(0.002);
    const loud = await collect(gain(stream(flat), { gain: 9, fadeIn: 0, fadeOut: 0, total: RATE }));
    expect(Math.max(...loud)).toBe(1);
    expect(await peakOf(stream(flat))).toBe(0.5);
  });

  test("long pauses shrink, short ones and all the sound stay", async () => {
    const quiet = (s: number) => new Float32Array(Math.round(s * RATE));
    const data = join(quiet(2), tone(1), quiet(0.3), tone(1), quiet(5), tone(1), quiet(3));
    const out = await collect(removeSilence(stream(data), RATE, { threshold: -40, minPause: 0.6 }));
    // 0.12 before + 1 + 0.3 + 1 + 0.24 + 1 + 0.12 after
    expect(out.length / RATE).toBeCloseTo(3.78, 1);
    let energy = 0;
    for (const v of out) energy += v * v;
    expect(energy / RATE).toBeCloseTo(3 * 0.125, 2);
    expect(await collect(removeSilence(stream(quiet(2)), RATE, { threshold: -40, minPause: 0.6 }))).toHaveLength(0);
  });

  for (const speed of [0.5, 1.5, 3]) {
    test(`at ${speed}x the length changes and the pitch does not`, async () => {
      const out = await collect(stretch(stream(tone(4)), RATE, speed));
      expect(out.length / RATE).toBeCloseTo(4 / speed, 1);
      const middle = out.subarray(RATE * 0.1, out.length - RATE * 0.1);
      expect(Math.abs(pitch(middle) - 440)).toBeLessThan(8);
      // A bad join would cancel out and leave a dip.
      for (let i = 0; i + 400 < middle.length; i += 400) {
        expect(Math.max(...middle.subarray(i, i + 400))).toBeGreaterThan(0.4);
      }
    });
  }
});

describe("sample rate", () => {
  for (const [from, to] of [[44100, 48000], [48000, 16000], [8000, 44100]]) {
    test(`${from} to ${to} keeps the tone within a thousandth`, async () => {
      const sine = (rate: number) =>
        Float32Array.from({ length: rate }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 440 * i) / rate));
      const out = await collect(resample(stream(sine(from)), from, to));
      expect(out).toHaveLength(to);
      const ideal = sine(to);
      let worst = 0;
      for (let i = 2000; i < to - 2000; i++) worst = Math.max(worst, Math.abs(out[i] - ideal[i]));
      expect(worst).toBeLessThan(0.001);
    });
  }

  test("pitches the new rate cannot hold are removed", async () => {
    const high = Float32Array.from({ length: 48000 }, (_, i) => Math.sin((2 * Math.PI * 12000 * i) / 48000));
    const out = await collect(resample(stream(high), 48000, 16000));
    expect(Math.max(...out.subarray(1000, 15000))).toBeLessThan(0.01);
  });
});

describe("settings", () => {
  test("odd video sizes drop to the even size H.264 needs", () => {
    expect(evenSize({ width: 641, height: 361 })).toEqual({ width: 640, height: 360 });
    expect(evenSize({ width: 640, height: 360 })).toBeNull();
  });

  test("times read and write", () => {
    expect(["90", "1:30", "1:02:03.5", "0,5"].map(parseTime)).toEqual([90, 90, 3723.5, 0.5]);
    expect(["", "1:", "abc", "1:2:3:4", "-5"].map(parseTime)).toEqual([null, null, null, null, null]);
    expect([0, 83.5, 59.96, 3723].map(formatTime)).toEqual(["0:00", "1:23.5", "1:00", "1:02:03"]);
  });

  test("a crop is the largest even frame of its shape, inside the video", () => {
    expect(cropRect(1920, 1080, { ratio: "9:16", x: 50, y: 50 })).toEqual({ left: 657, top: 0, width: 606, height: 1080 });
    expect(cropRect(1080, 1920, { ratio: "1:1", x: 0, y: 100 })).toEqual({ left: 0, top: 840, width: 1080, height: 1080 });
  });

  test("720p means the short side, and nothing grows", () => {
    expect(shrinkTo(3840, 2160, 720)).toEqual({ width: 1280, height: 720 });
    expect(shrinkTo(1080, 1920, 720)).toEqual({ width: 720, height: 1280 });
    expect(shrinkTo(640, 360, 720)).toBeNull();
  });

  test("a compressed video always aims below what it has", () => {
    expect(targetBitrate("balanced", 1920 * 1080, 20_000_000)).toBeLessThan(5_000_000);
    expect(targetBitrate("light", 1920 * 1080, 1_000_000)).toBe(750_000);
  });

  test("stills are spread evenly or stepped from zero", () => {
    expect(frameTimes({ mode: "count", count: 2, every: 1 }, 10)).toEqual([2.5, 7.5]);
    expect(frameTimes({ mode: "every", count: 2, every: 4 }, 10)).toEqual([0, 4, 8]);
    expect(frameTimes({ mode: "every", count: 2, every: 5 }, 10)).toEqual([0, 5]);
  });
});

test("Change Video Speed can also keep just a part, and refuses an end before the start", () => {
  const speed = MEDIA_DEFAULTS["video-speed"];
  expect(speed).toEqual({ kind: "video-speed", speed: 1.5, start: 0, end: null });
  expect(mediaOptionsReady(speed)).toBe(true);
  expect(mediaOptionsReady({ ...speed, speed: 1 })).toBe(false);
  expect(mediaOptionsReady({ ...speed, speed: 1, start: 5 })).toBe(true);
  expect(mediaOptionsReady({ ...speed, start: 10, end: 4 })).toBe(false);
});
