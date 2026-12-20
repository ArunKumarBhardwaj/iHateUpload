import { expect, test } from "bun:test";

import { csvToJson, jsonToCsv, recordsOf } from "./csv-json";

const BOM = "\uFEFF";

test("CSV rows become objects keyed by the header row", () => {
  const csv = 'name,age,city\r\nAsha,34,"Pune, MH"\r\n"Ravi ""RK""",29,Delhi\r\n';
  expect(JSON.parse(csvToJson(csv).json)).toEqual([
    { name: "Asha", age: 34, city: "Pune, MH" },
    { name: 'Ravi "RK"', age: 29, city: "Delhi" },
  ]);
});

test("only canonical numbers and true/false change type, so nothing is lost", () => {
  const csv = "zip,amount,big,flag,neg,exp,blank\n00123,12.50,12345678901234567890,true,-4,1e5,\n";
  const [row] = JSON.parse(csvToJson(csv).json);
  expect(row).toEqual({ zip: "00123", amount: "12.50", big: "12345678901234567890", flag: true, neg: -4, exp: "1e5", blank: "" });
});

test("semicolons, tabs, a BOM, quoted newlines and ragged rows are handled, every record with every key", () => {
  const csv = `${BOM}a;b\n1;"line one\nline two"\n2\n3;4;5\n`;
  const { json, rows, columns } = csvToJson(csv);
  expect(JSON.parse(json)).toEqual([
    { a: 1, b: "line one\nline two", "column 3": "" },
    { a: 2, b: "", "column 3": "" },
    { a: 3, b: 4, "column 3": 5 },
  ]);
  expect([rows, columns]).toEqual([3, 3]);
  expect(JSON.parse(csvToJson("x\ty\n1\t2").json)).toEqual([{ x: 1, y: 2 }]);
});

test("blank and repeated headers get names of their own", () => {
  expect(JSON.parse(csvToJson("id,,id\n1,2,3").json)).toEqual([{ id: 1, "column 2": 2, id_2: 3 }]);
});

test("an empty CSV is an error a person can act on", () => {
  expect(() => csvToJson("\n\n")).toThrow("has no rows");
});

test("JSON records become CSV with every key as a column, Excel-ready", () => {
  const json = JSON.stringify([
    { name: "Asha", tags: ["a", "b"], address: { city: "Pune", pin: "411001" } },
    { name: 'Ravi "RK"', note: "two\nlines", ok: false, gone: null },
  ]);
  const { csv, rows, columns } = jsonToCsv(json);
  expect(csv).toBe(
    `${BOM}name,tags,address.city,address.pin,note,ok,gone\r\n` +
      `Asha,"[""a"",""b""]",Pune,411001,,,\r\n` +
      `"Ravi ""RK""",,,,"two\nlines",false,\r\n`,
  );
  expect([rows, columns]).toEqual([2, 7]);
});

test("records are found in wrappers, single objects, JSON Lines and plain lists", () => {
  expect(recordsOf({ meta: { page: 1 }, data: [{ a: 1 }, { a: 2 }] })).toEqual([{ a: 1 }, { a: 2 }]);
  expect(recordsOf({ a: 1 })).toEqual([{ a: 1 }]);
  expect(recordsOf([1, "x"])).toEqual([{ value: 1 }, { value: "x" }]);
  expect(jsonToCsv('{"a":1}\n{"a":2,"b":3}\n').csv).toBe(`${BOM}a,b\r\n1,\r\n2,3\r\n`);
});

test("CSV to JSON to CSV gives the same table back", () => {
  const csv = `${BOM}name,qty,note\r\nPen,2,"a, b"\r\nInk,0012,"say ""hi"""\r\n`;
  expect(jsonToCsv(csvToJson(csv).json).csv).toBe(csv);
});

test("broken JSON names the line it broke on", () => {
  expect(() => jsonToCsv('[{"a":1},\n{"a":}]')).toThrow("This file is not valid JSON. The first mistake is at line 2, column 6.");
});
