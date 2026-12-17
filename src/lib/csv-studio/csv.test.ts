import { expect, test } from "bun:test";
import { exportTable, parseTable, removeDuplicates, visibleRows } from "./csv";

test("preserves quotes, line breaks, leading zeroes and empty fields through CSV and TSV", () => {
  const table = parseTable('\uFEFFid,"last, first",note\r\n007,"Smith, Jo","one\r\n""two"""\r\n1,x,\r\n');
  expect(table.rows).toEqual([
    ["007", "Smith, Jo", 'one\r\n"two"'],
    ["1", "x", ""],
  ]);
  for (const format of ["csv", "tsv"] as const) expect(parseTable(exportTable(table, format))).toEqual(table);
});

test("normalizes uneven headerless rows without discarding data", () => {
  expect(parseTable("a;b\rc\rd;e;f", "", false)).toEqual({
    headers: ["Column 1", "Column 2", "Column 3"],
    rows: [
      ["a", "b", ""],
      ["c", "", ""],
      ["d", "e", "f"],
    ],
  });
});

test("rejects malformed quotes and excessively wide tables", () => {
  expect(() => parseTable('a,b\n1,"oops')).toThrow();
  expect(() => parseTable('a,b\n1,"oops"x')).toThrow();
  expect(() => parseTable(",".repeat(500))).toThrow();
});

test("search and decimal sorting preserve source indexes for edits", () => {
  const rows = [
    ["X", "12"],
    ["x", "-2.3"],
    ["a", "0"],
    ["x", ""],
  ];
  expect(visibleRows(rows, "x", { column: 1, descending: false })).toEqual([1, 0, 3]);
  expect(visibleRows(rows, "", { column: 1, descending: true })).toEqual([0, 2, 1, 3]);
});

test("dedupe compares whole rows and keeps the first occurrence", () => {
  expect(
    removeDuplicates([
      ["a,b", "c"],
      ["a", "b,c"],
      ["a,b", "c"],
    ]),
  ).toEqual([
    ["a,b", "c"],
    ["a", "b,c"],
  ]);
});

test("JSON keeps every value under duplicate, blank and special headers", () => {
  const table = parseTable("x,x,x_2,,__proto__\n01,2,3,4,5");
  expect(JSON.parse(exportTable(table, "json"))).toEqual([
    { x: "01", x_2: "2", x_2_2: "3", "Column 4": "4", ["__proto__"]: "5" },
  ]);
});

test("pasted TSV can contain commas in an unquoted heading", () => {
  expect(parseTable("Last, First\tID\nSmith, Jo\t007").rows).toEqual([["Smith, Jo", "007"]]);
});
