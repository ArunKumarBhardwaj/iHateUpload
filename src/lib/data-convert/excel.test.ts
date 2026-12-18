import { expect, test } from "bun:test";
import * as XLSX from "xlsx";

import { excelToCsv, excelToJson } from "./excel";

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
