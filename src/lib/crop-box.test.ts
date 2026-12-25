import { describe, expect, test } from "bun:test";

import { cropPixels, MIN_SIDE, moveBox, sizeBox } from "./crop-box";

describe("cropPixels", () => {
  test("a box in the middle keeps the pixels under it", () => {
    expect(cropPixels({ width: 200, height: 100 }, { x: 0.25, y: 0.1, w: 0.5, h: 0.6 })).toEqual({ left: 50, top: 10, width: 100, height: 60 });
  });

  test("the right half of an odd width stops at the last column", () => {
    // 101 wide: half is 50.5. Rounding the start and the size apart gives 51 + 51 = 102, one past the edge.
    expect(cropPixels({ width: 101, height: 101 }, { x: 0.5, y: 0.5, w: 0.5, h: 0.5 })).toEqual({ left: 51, top: 51, width: 50, height: 50 });
  });

  test("no box at any size reaches outside the picture or keeps nothing", () => {
    for (let side = 1; side <= 130; side++) {
      for (const [x, w] of [[0, 1], [0.95, 0.05], [0.333, 0.667], [0.08, 0.84], [0.5, 0.5], [0, 0.05]]) {
        const p = cropPixels({ width: side, height: side }, { x, y: x, w, h: w });
        expect(p.left).toBeGreaterThanOrEqual(0);
        expect(p.width).toBeGreaterThanOrEqual(1);
        expect(p.left + p.width).toBeLessThanOrEqual(side);
      }
    }
  });
});

describe("moving and sizing", () => {
  const box = { x: 0.2, y: 0.2, w: 0.5, h: 0.5 };

  test("a moved box keeps its size and stops at the edges", () => {
    expect(moveBox(box, 0.1, -0.1)).toEqual({ x: 0.30000000000000004, y: 0.1, w: 0.5, h: 0.5 });
    expect(moveBox(box, 9, -9)).toEqual({ x: 0.5, y: 0, w: 0.5, h: 0.5 });
  });

  test("a resized box keeps its top left corner, never leaves the picture and never vanishes", () => {
    expect(sizeBox(box, 9, 9)).toEqual({ x: 0.2, y: 0.2, w: 0.8, h: 0.8 });
    expect(sizeBox(box, -9, -9)).toEqual({ x: 0.2, y: 0.2, w: MIN_SIDE, h: MIN_SIDE });
  });
});
