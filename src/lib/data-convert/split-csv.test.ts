import { expect, test } from "bun:test";

import { splitCsv } from "./split-csv";

test("each part gets the header and its share of rows, in order", () => {
  const csv = "name,city\nAsha,Pune\nBen,Leeds\nChen,Taipei\nDara,Cork\nEli,Lima\n";
  const { parts, rows } = splitCsv(csv, 2);
  expect(rows).toBe(5);
  expect(parts).toEqual([
    "name,city\nAsha,Pune\nBen,Leeds\n",
    "name,city\nChen,Taipei\nDara,Cork\n",
    "name,city\nEli,Lima\n",
  ]);
});

test("a quoted cell with a line break stays in one row, and Excel's BOM and CRLF are kept", () => {
  const csv = '\uFEFFid,note\r\n1,"two\r\nlines, ""quoted"""\r\n2,plain\r\n3,last';
  const { parts } = splitCsv(csv, 1);
  expect(parts).toEqual([
    '\uFEFFid,note\r\n1,"two\r\nlines, ""quoted"""\r\n',
    "\uFEFFid,note\r\n2,plain\r\n",
    "\uFEFFid,note\r\n3,last\r\n",
  ]);
});

test("blank lines are not rows, and semicolons or tabs are left alone", () => {
  const { parts, rows } = splitCsv("a;b\n1;2\n\n3;4\n\n", 10);
  expect(rows).toBe(2);
  expect(parts).toEqual(["a;b\n1;2\n3;4\n"]);
});

test("refuses what cannot be split, and too many tiny parts", () => {
  expect(() => splitCsv("", 10)).toThrow("is empty");
  expect(() => splitCsv("only,header\n", 10)).toThrow("only a header");
  const big = "h\n" + "x\n".repeat(5000);
  expect(() => splitCsv(big, 1)).toThrow("would make 5,000 files. Pick at least 5 rows per file");
});
