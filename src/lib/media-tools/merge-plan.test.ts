import { expect, test } from "bun:test";

import { clipStarts, mergeFrame } from "./merge-plan";

test("the joined video takes the first clip's frame, up to 1080p, even-sized for MP4", () => {
  expect(mergeFrame({ width: 1280, height: 720 })).toEqual({ width: 1280, height: 720 });
  expect(mergeFrame({ width: 1080, height: 1920 })).toEqual({ width: 1080, height: 1920 });
  expect(mergeFrame({ width: 3840, height: 2160 })).toEqual({ width: 1920, height: 1080 });
  expect(mergeFrame({ width: 2160, height: 3840 })).toEqual({ width: 1080, height: 1920 });
  expect(mergeFrame({ width: 641, height: 359 })).toEqual({ width: 640, height: 358 });
});

test("clips follow one another with no gap", () => {
  expect(clipStarts([2.5, 1, 4])).toEqual([0, 2.5, 3.5]);
  expect(clipStarts([])).toEqual([]);
  expect(clipStarts([-1, 2])).toEqual([0, 0]);
});
