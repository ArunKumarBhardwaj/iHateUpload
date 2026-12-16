import { expect, test } from "bun:test";

import { labelColour, paletteOf, paletteReport } from "./palette";

/** Bands of flat colour: [r, g, b, alpha, rows]. */
function bands(width: number, rows: [number, number, number, number, number][]) {
  const height = rows.reduce((n, r) => n + r[4], 0);
  const data = new Uint8ClampedArray(width * height * 4);
  let y = 0;
  for (const [r, g, b, a, n] of rows) {
    for (let i = 0; i < width * n; i++) data.set([r, g, b, a], (y * width + i) * 4);
    y += n;
  }
  return { data, width, height };
}

test("finds the flat colours of a picture, biggest first, with their share", () => {
  const px = bands(10, [
    [230, 57, 70, 255, 5],
    [29, 53, 87, 255, 3],
    [241, 250, 238, 255, 2],
  ]);
  expect(paletteOf(px, 3)).toEqual([
    { hex: "#e63946", rgb: [230, 57, 70], share: 0.5 },
    { hex: "#1d3557", rgb: [29, 53, 87], share: 0.3 },
    { hex: "#f1faee", rgb: [241, 250, 238], share: 0.2 },
  ]);
});

test("asking for more colours than the picture has returns only the real ones", () => {
  const px = bands(4, [
    [0, 0, 0, 255, 2],
    [255, 255, 255, 255, 2],
  ]);
  expect(paletteOf(px, 8).map((s) => s.hex)).toEqual(["#000000", "#ffffff"]);
});

test("see-through pixels are left out", () => {
  const px = bands(4, [
    [255, 0, 0, 0, 9],
    [0, 128, 0, 255, 1],
  ]);
  expect(paletteOf(px, 4)).toEqual([{ hex: "#008000", rgb: [0, 128, 0], share: 1 }]);
  expect(paletteOf(bands(2, [[1, 2, 3, 0, 2]]), 4)).toEqual([]);
});

test("a smooth gradient is split into evenly sized steps", () => {
  const width = 256;
  const data = new Uint8ClampedArray(width * 4);
  for (let x = 0; x < width; x++) data.set([x, x, x, 255], x * 4);
  const swatches = paletteOf({ data, width, height: 1 }, 4);
  expect(swatches.map((s) => s.share)).toEqual([0.25, 0.25, 0.25, 0.25]);
  expect(swatches.map((s) => s.rgb[0]).sort((a, b) => a - b)).toEqual([32, 96, 160, 224]);
});

test("the report lists hex, rgb and share, and CSS variables", () => {
  const report = paletteReport("logo.png", [{ hex: "#e63946", rgb: [230, 57, 70], share: 0.5 }]);
  expect(report).toContain("#e63946  rgb(230, 57, 70)   50.0%");
  expect(report).toContain(":root {\n  --colour-1: #e63946;\n}");
  expect(labelColour([255, 255, 255])).toBe("#111111");
  expect(labelColour([29, 53, 87])).toBe("#ffffff");
});

test("big pictures are sampled on a grid of real pixels, never blended", () => {
  const px = bands(1000, [
    [230, 57, 70, 255, 500],
    [29, 53, 87, 255, 500],
  ]);
  const swatches = paletteOf(px, 4, 10_000);
  expect(swatches.map((s) => s.hex).sort()).toEqual(["#1d3557", "#e63946"]);
  expect(swatches.map((s) => s.share)).toEqual([0.5, 0.5]);
});
