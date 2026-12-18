import { expect, test } from "bun:test";
import * as XLSX from "xlsx";

import { excelToCsv, excelToJson } from "./excel";

import { processToExcel, workbook as exportWorkbook } from "./to-excel";
import { createFileItems } from "@/lib/job";

const BOM = "\uFEFF";

function workbook(sheets: { name: string; rows: unknown[][]; hidden?: boolean; edit?: (ws: XLSX.WorkSheet) => void }[]) {
  const wb = XLSX.utils.book_new();
  for (const s of sheets) {
    const ws = XLSX.utils.aoa_to_sheet(s.rows);
    s.edit?.(ws);
    XLSX.utils.book_append_sheet(wb, ws, s.name);
  }
  wb.Workbook = { Sheets: sheets.map((s) => ({ Hidden: s.hidden ? 1 : 0 })) };
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }));
}

test("one visible sheet gives one CSV with cells as Excel shows them", async () => {
  const data = workbook([
    {
      name: "Orders",
      rows: [["id", "item", "price", "date"], ["00123", "Pen, blue", 12.5, 45678], ["7", 'Ink "black"', 3, 45679]],
      edit: (ws) => {
        ws.C2.z = "0.00";
        ws.D2.z = "yyyy-mm-dd";
        ws.D3.z = "yyyy-mm-dd";
      },
    },
  ]);
  expect(await excelToCsv(data)).toEqual([
    {
      sheet: "Orders",
      csv: `${BOM}id,item,price,date\r\n00123,"Pen, blue",12.50,2025-01-21\r\n7,"Ink ""black""",3,2025-01-22\r\n`,
    },
  ]);
});

test("every visible sheet becomes its own CSV; hidden sheets and empty sheets are left out", async () => {
  const data = workbook([
    { name: "A", rows: [["x"], [1]] },
    { name: "Secret", rows: [["y"], [2]], hidden: true },
    { name: "Empty", rows: [] },
    { name: "B", rows: [["z"], [3]] },
  ]);
  expect((await excelToCsv(data)).map((s) => s.sheet)).toEqual(["A", "B"]);
});

test("Excel to JSON uses the real cell values: numbers, true/false, ISO dates, text as typed", async () => {
  const data = workbook([
    {
      name: "S",
      rows: [["zip", "amount", "paid", "due", "note"], ["00123", 1200.5, true, 45678, "42"]],
      edit: (ws) => {
        ws.B2.z = "#,##0.00";
        ws.D2.z = "dd-mm-yyyy";
      },
    },
  ]);
  expect(JSON.parse(await excelToJson(data))).toEqual([
    { zip: "00123", amount: 1200.5, paid: true, due: "2025-01-21", note: "42" },
  ]);
});

test("Excel to JSON keeps one list per sheet", async () => {
  const one = workbook([{ name: "S", rows: [["zip", "qty"], ["00123", 4]] }]);
  expect(JSON.parse(await excelToJson(one))).toEqual([{ zip: "00123", qty: 4 }]);
  const two = workbook([
    { name: "S1", rows: [["a"], [1]] },
    { name: "S2", rows: [["b"], ["x"]] },
  ]);
  expect(JSON.parse(await excelToJson(two))).toEqual({ S1: [{ a: 1 }], S2: [{ b: "x" }] });
});

test("a workbook with nothing in it says so", async () => {
  await expect(excelToCsv(workbook([{ name: "Empty", rows: [] }]))).rejects.toThrow("has no cells");
});

test("CSV and TSV export keeps identifiers, line breaks and apparent formulas as text", async () => {
  const files = createFileItems([
    new File(['id,qty,value,note\n0012,3,=1+2,"A\nB"'], "table.csv"),
    new File(["id\tname\n1234567890123456\ta,b,c"], "table.tsv"),
  ]);
  const results = await processToExcel("csv-to-excel", files, () => {});
  expect(new Set(results.map(r => r.name)).size).toBe(2);
  const [a, b] = await Promise.all(results.map(async r => XLSX.read(await r.blob.arrayBuffer()).Sheets.Data));
  expect(a.A2.v).toBe("0012");
  expect(a.B2.v).toBe(3);
  expect(a.C2.f).toBeUndefined();
  expect(a.C2.v).toBe("=1+2");
  expect(a.D2.v).toBe("A\nB");
  expect(b.A2.v).toBe("1234567890123456");
  expect(b.B2.v).toBe("a,b,c");
});

test("JSON Lines export preserves distinct types, missing fields and nested values", async () => {
  const file = new File(['{"id":12345678901234567890,"city":{"name":"東京"}}\n{"id":"123","ok":true}'], "data.jsonl");
  const [result] = await processToExcel("json-to-excel", createFileItems([file]), () => {});
  const sheet = XLSX.read(await result.blob.arrayBuffer()).Sheets.Data;
  expect(sheet.A2.v).toBe("12345678901234567890");
  expect(sheet.A3.v).toBe("123");
  expect(sheet.B1.v).toBe("city.name");
  expect(sheet.B2.v).toBe("東京");
  expect(sheet.C3.v).toBe(true);
});

test("rejects empty or oversized sheets instead of truncating data", () => {
  expect(() => exportWorkbook([])).toThrow("no cells");
  expect(() => exportWorkbook([["x".repeat(32768)]])).toThrow("32,767");
  expect(() => exportWorkbook([Array(16385).fill("x")])).toThrow("16,384");
});


test("CSV export handles commas inside semicolon-delimited cells and reports broken quotes", async () => {
  const convert = (text: string) => processToExcel("csv-to-excel", createFileItems([new File([text], "names.csv")]), () => {});
  const [result] = await convert('name;tags\nAda;"a,b,c,d"');
  expect(XLSX.read(await result.blob.arrayBuffer()).Sheets.Data.B2.v).toBe("a,b,c,d");
  await expect(convert('name;tags\nAda;"broken')).rejects.toThrow("Missing closing quote");
});

test("merge workbooks in order with unique names, hidden sheets omitted and formulas flattened", async () => {
  const { mergeExcel } = await import("./merge-excel");
  const bytes = workbook([
    { name: "Data", rows: [[3]], edit: sheet => { sheet.A1.f = "1+2"; } },
    { name: "Private", rows: [["hidden"]], hidden: true },
  ]);
  const files = createFileItems(["Order.xlsx", "order.xlsx"].map(name => new File([bytes], name)));
  const [out] = await mergeExcel(files, () => {});
  const book = XLSX.read(await out.blob.arrayBuffer());
  expect(book.SheetNames).toEqual(["Order", "order (2)"]);
  expect(book.Sheets.Order.A1.v).toBe(3);
  expect(book.Sheets.Order.A1.f).toBeUndefined();
  await expect(mergeExcel(files.slice(0, 1), () => {})).rejects.toThrow("two spreadsheets");
});
