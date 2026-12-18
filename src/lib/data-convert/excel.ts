import { visibleSheetNames } from "@/lib/doc-render/excel";

import { headerNames } from "./csv-json";

export type SheetCsv = { sheet: string; csv: string };

/**
 * Like Excel's "CSV UTF-8": each cell as Excel displays it, a byte order mark and CRLF. One CSV per
 * visible sheet that has cells.
 */
export async function excelToCsv(data: ArrayBuffer | Uint8Array): Promise<SheetCsv[]> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(data, { type: "array", cellNF: true });
  const out: SheetCsv[] = [];
  for (const sheet of visibleSheetNames(wb)) {
    const body = XLSX.utils.sheet_to_csv(wb.Sheets[sheet], { RS: "\r\n", blankrows: false, strip: true });
    const lines = body.split("\r\n").filter((line) => line.replace(/,/g, "") !== "");
    if (lines.length > 0) out.push({ sheet, csv: `\uFEFF${lines.join("\r\n")}\r\n` });
  }
  if (out.length === 0) throw new Error("This workbook has no cells to convert.");
  return out;
}

type Value = string | number | boolean;
type XLSXModule = typeof import("xlsx");

/** Excel stores dates as day numbers with no time zone; read them as such, never through a local Date. */
function jsonValue(XLSX: XLSXModule, cell: import("xlsx").CellObject | undefined): Value {
  if (!cell || cell.t === "z" || cell.t === "e") return "";
  if (cell.t === "n" && cell.z && XLSX.SSF.is_date(String(cell.z))) {
    const d = XLSX.SSF.parse_date_code(Number(cell.v));
    const p = (n: number) => String(n).padStart(2, "0");
    const day = `${d.y}-${p(d.m)}-${p(d.d)}`;
    return d.H || d.M || d.S ? `${day}T${p(d.H)}:${p(d.M)}:${p(Math.round(d.S))}` : day;
  }
  if (cell.t === "n" || cell.t === "b") return cell.v as number | boolean;
  return String(cell.v ?? "");
}

/**
 * The cells' own values, not their formatting: 1200.5 rather than "1,200.50", dates as ISO.
 * One list of records for a single sheet; an object of lists, keyed by sheet name, for several.
 */
export async function excelToJson(data: ArrayBuffer | Uint8Array): Promise<string> {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(data, { type: "array", cellNF: true });
  const lists: [string, Record<string, Value>[]][] = [];
  for (const sheet of visibleSheetNames(wb)) {
    const ws = wb.Sheets[sheet];
    if (!ws["!ref"]) continue;
    const range = XLSX.utils.decode_range(ws["!ref"]);
    const rows: Value[][] = [];
    for (let r = range.s.r; r <= range.e.r; r++) {
      const row: Value[] = [];
      for (let c = range.s.c; c <= range.e.c; c++) row.push(jsonValue(XLSX, ws[XLSX.utils.encode_cell({ r, c })]));
      if (row.some((v) => v !== "")) rows.push(row);
    }
    if (rows.length === 0) continue;
    const [head, ...body] = rows;
    const keys = headerNames(head.map(String), head.length);
    lists.push([sheet, body.map((row) => Object.fromEntries(keys.map((k, i) => [k, row[i]])))]);
  }
  if (lists.length === 0) throw new Error("This workbook has no cells to convert.");
  const value = lists.length === 1 ? lists[0][1] : Object.fromEntries(lists);
  return `${JSON.stringify(value, null, 2)}\n`;
}
