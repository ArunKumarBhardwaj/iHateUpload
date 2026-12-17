import { expect, test } from "bun:test";
import { countText } from "./word-count";

test("counts visible characters, including combined accents and family emoji", () => {
  expect(countText("e\u0301 👨‍👩‍👧‍👦")).toEqual({ words: 1, characters: 3, nonSpace: 2, sentences: 1, paragraphs: 1 });
});

test("counts contractions, numbers and paragraphs separated by blank lines", () => {
  const result = countText("Don't stop!\r\n \r\n\r\nCount 3.14 now.");
  expect(result.words).toBe(5);
  expect(result.sentences).toBe(2);
  expect(result.paragraphs).toBe(2);
  expect(countText("one\ntwo").paragraphs).toBe(1);
});

test("handles whitespace and words without spaces", () => {
  expect(countText(" \t\n")).toEqual({ words: 0, characters: 3, nonSpace: 0, sentences: 0, paragraphs: 0 });
  expect(countText("你好世界").words).toBeGreaterThan(1);
});
