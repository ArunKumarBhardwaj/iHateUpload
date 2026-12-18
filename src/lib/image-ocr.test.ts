import { expect, test } from "bun:test";
import { cellsFromWords, columnBreaks } from "./image-ocr";

const word = (str: string, x: number, y: number) => ({ str, x, y, w: 30, size: 20 });
const words = [word("12", 230, 52), word("Red", 0, 50), word("Tea", 36, 51),
  word("Item", 0, 10), word("Code", 130, 10), word("Qty", 230, 10)];

test("aligned whitespace preserves missing cells and keeps phrases together", () => {
  const cuts = columnBreaks(words);
  expect(cuts).toHaveLength(2);
  expect(cellsFromWords(words, cuts)).toEqual([["Item","Code","Qty"],["Red Tea","","12"]]);
});

test("manual column separators regroup the recognized words without a second scan", () => {
  expect(cellsFromWords(words, [33,100,200])[1]).toEqual(["Red","Tea","","12"]);
  expect(cellsFromWords(words, [200])[0]).toEqual(["Item Code","Qty"]);
  expect(cellsFromWords([], [])).toEqual([]);
});
