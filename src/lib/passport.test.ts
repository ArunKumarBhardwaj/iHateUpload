import { expect, test } from "bun:test";
import { papers, portraitCrop, sheetLayout, specs } from "./passport";

test("print layouts keep margins and separation at true size", () => {
  for (const paper of papers) for (const { mm } of specs) {
    if (!mm) continue;
    const copies = sheetLayout(paper, mm);
    expect(copies.length).toBeGreaterThan(0);
    for (const [index, {x,y}] of copies.entries()) {
      expect(Math.min(x,y,paper.width-x-mm[0],paper.height-y-mm[1])).toBeGreaterThanOrEqual(3.999);
      expect(copies.slice(0,index).every(pos => Math.abs(pos.x-x) >= mm[0] || Math.abs(pos.y-y) >= mm[1])).toBe(true);
    }
  }
  expect(sheetLayout(papers[0], [35,45])).toHaveLength(6);
  expect(sheetLayout(papers[0], [50.8,50.8])).toHaveLength(2);
});

test("portrait crop keeps aspect ratio at the source boundary", () => {
  const crop = portraitCrop({width: 900, height: 600}, [630,810], 2, 100, 100);
  expect(crop.width / crop.height).toBeCloseTo(7/9);
  expect(crop.left + crop.width).toBeCloseTo(900);
  expect(crop.top + crop.height).toBeCloseTo(600);
});
