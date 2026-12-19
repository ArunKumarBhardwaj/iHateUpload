import { describe, expect, test } from "bun:test";

import { area, outlines, pathOf, quantize, simplify, traceToSvg, withoutBlends, type Px } from "./trace";

function maskOf(rows: string[]) {
  const width = rows[0].length;
  const mask = new Uint8Array(width * rows.length);
  rows.forEach((row, y) => [...row].forEach((c, x) => (mask[y * width + x] = c === "#" ? 1 : 0)));
  return { mask, width, height: rows.length };
}
const traced = (rows: string[]) => {
  const m = maskOf(rows);
  return outlines(m.mask, m.width, m.height);
};
/** Area of every loop together, holes counting against: must equal the pixels inside. */
const filled = (loops: [number, number][][]) => loops.reduce((sum, loop) => sum + area(loop), 0);

describe("outlines follow the pixel edges exactly", () => {
  test("a square is four corners", () => {
    const loops = traced(["....", ".##.", ".##.", "...."]);
    expect(loops).toHaveLength(1);
    expect(loops[0]).toHaveLength(4);
    expect(area(loops[0])).toBe(4);
  });

  test("a ring has an outer edge and a hole running the other way", () => {
    const loops = traced(["#####", "#...#", "#...#", "#####"]);
    expect(loops).toHaveLength(2);
    expect(loops.map(area).sort((a, b) => a - b)).toEqual([-6, 20]);
    expect(filled(loops)).toBe(14);
  });

  test("shapes touching only at a corner stay two shapes", () => {
    const loops = traced(["#.", ".#"]);
    expect(loops).toHaveLength(2);
    expect(filled(loops)).toBe(2);
  });

  test("an odd shape with steps keeps every pixel", () => {
    const rows = ["..###...", ".#####..", "##.#.##.", "#######.", ".#.#.#..", "........"];
    const pixels = rows.join("").split("").filter((c) => c === "#").length;
    expect(filled(traced(rows))).toBe(pixels);
  });
});

test("a staircase becomes one straight slope", () => {
  const stairs: [number, number][] = [];
  for (let i = 0; i < 10; i++) stairs.push([i, i], [i + 1, i]);
  stairs.push([10, 10], [0, 10]);
  const straight = simplify(stairs);
  expect(straight.length).toBeLessThanOrEqual(4);
});

test("square corners stay sharp and a round shape becomes curves", () => {
  expect(pathOf([[0, 0], [10, 0], [10, 10], [0, 10]])).not.toContain("Q");
  const round: [number, number][] = Array.from({ length: 16 }, (_, i) => [
    10 + 8 * Math.cos((i / 16) * 2 * Math.PI),
    10 + 8 * Math.sin((i / 16) * 2 * Math.PI),
  ]);
  expect(pathOf(round)).not.toContain("L");
});

function picture(width: number, height: number, paint: (x: number, y: number) => [number, number, number, number]): Px {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set(paint(x, y), (y * width + x) * 4);
  return { data, width, height };
}
const logo = picture(120, 80, (x, y) => {
  if ((x - 35) ** 2 + (y - 40) ** 2 < 25 ** 2) return [220, 30, 30, 255];
  if (x > 70 && x < 110 && y > 20 && y < 60) return [20, 60, 200, 255];
  return [255, 255, 255, 255];
});

describe("whole pictures", () => {
  test("a logo comes out as its own colours, background first, at the original size", () => {
    const { svg, colours } = traceToSvg(logo, 8, { width: 240, height: 160 });
    expect(colours).toBe(3);
    expect(svg).toStartWith('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160">');
    expect(svg).toContain('<rect width="240" height="160" fill="#ffffff"/>');
    expect(svg).toContain('fill="#dc1e1e"');
    expect(svg).toContain('fill="#143cc8"');
    expect(svg.indexOf("#ffffff")).toBeLessThan(svg.indexOf("#dc1e1e"));
  });

  test("black and white keeps only the ink, on a see-through background", () => {
    const { svg } = traceToSvg(logo, "bw");
    expect(svg).not.toContain("<rect");
    expect(svg).toContain('fill="#000000"');
    expect(svg).not.toContain('fill="#ffffff"');
  });

  test("see-through pixels stay see-through", () => {
    const sticker = picture(60, 60, (x, y) => ((x - 30) ** 2 + (y - 30) ** 2 < 20 ** 2 ? [0, 150, 0, 255] : [0, 0, 0, 0]));
    const { svg } = traceToSvg(sticker, 8);
    expect(svg).not.toContain("<rect");
    expect(svg.match(/<path/g)).toHaveLength(1);
    const { labels } = quantize(sticker, 8);
    expect(labels[0]).toBe(-1);
  });

  test("smoothed edges do not add fringe colours", () => {
    // A red disc whose edge fades into white over three pixels, as drawn by any browser or app.
    const soft = picture(100, 100, (x, y) => {
      const t = Math.min(1, Math.max(0, (Math.hypot(x - 50, y - 50) - 30) / 3));
      return [Math.round(200 + 55 * t), Math.round(20 + 235 * t), Math.round(20 + 235 * t), 255];
    });
    expect(traceToSvg(soft, 8).colours).toBe(2);
  });

  test("a small colour of its own is kept; only mixes go", () => {
    const sw = (rgb: [number, number, number], share: number) => ({ rgb, share, hex: "" });
    const kept = withoutBlends([sw([255, 255, 255], 0.6), sw([200, 20, 20], 0.37), sw([228, 138, 138], 0.02), sw([20, 160, 40], 0.01)]);
    expect(kept.map((s) => s.rgb)).toEqual([[255, 255, 255], [200, 20, 20], [20, 160, 40]]);
  });

  test("a lone speck is dropped", () => {
    const specked = picture(40, 40, (x, y) => (x === 20 && y === 20 ? [0, 0, 0, 255] : [255, 255, 255, 255]));
    expect(traceToSvg(specked, 4).svg).not.toContain("<path");
  });
});
