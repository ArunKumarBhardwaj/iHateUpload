import { describe, expect, test } from "bun:test";
import { autoLevel, toMono } from "./mono";

function pixels(values: [number, number, number, number][]) {
  return new Uint8ClampedArray(values.flat());
}

describe("toMono", () => {
  test("grey keeps brightness and transparency", () => {
    const d = pixels([
      [255, 0, 0, 255],
      [0, 255, 0, 128],
      [255, 255, 255, 0],
    ]);
    toMono(d, 3, 1, "gray", null);
    expect([...d]).toEqual([76, 76, 76, 255, 149, 149, 149, 128, 255, 255, 255, 0]);
  });

  test("two-tone splits at the given level", () => {
    const d = pixels([
      [100, 100, 100, 255],
      [101, 101, 101, 255],
    ]);
    expect(toMono(d, 2, 1, "bw", 100)).toBe(100);
    expect([d[0], d[4]]).toEqual([0, 255]);
  });

  test("the automatic level falls between ink and paper and ignores see-through pixels", () => {
    const values: [number, number, number, number][] = [];
    for (let i = 0; i < 50; i++) values.push([30, 30, 30, 255]);
    for (let i = 0; i < 50; i++) values.push([220, 220, 220, 255]);
    for (let i = 0; i < 500; i++) values.push([125, 125, 125, 0]);
    const level = autoLevel(pixels(values));
    expect(level).toBeGreaterThanOrEqual(30);
    expect(level).toBeLessThan(220);
    const d = pixels(values);
    toMono(d, values.length, 1, "bw", null);
    expect(d[0]).toBe(0);
    expect(d[50 * 4]).toBe(255);
  });

  test("dots keep the average shade of a flat grey", () => {
    const w = 64;
    const values: [number, number, number, number][] = Array.from({ length: w * w }, () => [64, 64, 64, 255]);
    const d = pixels(values);
    toMono(d, w, w, "dither", null);
    let white = 0;
    for (let o = 0; o < d.length; o += 4) {
      expect(d[o] === 0 || d[o] === 255).toBe(true);
      if (d[o] === 255) white++;
    }
    expect(Math.abs(white / (w * w) - 64 / 255)).toBeLessThan(0.02);
  });
});
