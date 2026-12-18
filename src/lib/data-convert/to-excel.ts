import * as XLSX from "xlsx";
import { maxBytes, parseTable } from "@/lib/csv-studio/csv";
import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";
import { jsonTable } from "./csv-json";

type Cell = string | number | boolean;
const mime = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// Limit the rectangular grid before expanding sparse JSON records or writing worksheet XML.
function checkSize(rows: number, columns: number) {
  if (!rows || !columns) throw Error("There are no cells to export.");
  if (columns > 16_384 || rows * columns > 500_000) {
    throw Error("Split the table into smaller files. Each workbook supports up to 500,000 cells and 16,384 columns.");
  }
}

export function workbook(rows: Cell[][], fromCsv = true) {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  checkSize(rows.length, width);
  const widths = Array.from({ length: width }, () => ({ wch: 10 }));
  const cells = rows.map((row, i) => row.map((value, j) => {
    const text = String(value);
    if (text.length > 32767) throw Error(`Row ${i + 1}, column ${j + 1} exceeds Excel’s 32,767 character limit.`);
    widths[j].wch = Math.min(48, Math.max(widths[j].wch, text.length + 2));
    // Excel stores only 15 significant digits. Keep identifiers and formatted decimals as text.
    if (text.replace(/[^0-9]/g, "").length > 15) return text;
    if (fromCsv && i && /^-?(0|[1-9]\d*)(\.\d+)?$/.test(text) && String(Number(text)) === text) return Number(text);
    return value;
  }));
  const sheet = XLSX.utils.aoa_to_sheet(cells);
  sheet["!cols"] = widths;
  if (rows.length > 1) sheet["!autofilter"] = { ref: sheet["!ref"]! };
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Data");
  const bytes = XLSX.write(book, { type: "array", bookType: "xlsx", compression: true });
  return new Blob([bytes], { type: mime });
}

function csvRows(text: string, filename: string) {
  const { headers, rows } = parseTable(text, /\.tsv$/i.test(filename) ? "\t" : "");
  return [headers, ...rows];
}

function jsonRows(text: string) {
  const { columns, records } = jsonTable(text);
  checkSize(records.length + 1, columns.length);
  return [columns, ...records.map(record => columns.map(key => record[key] ?? ""))];
}

export async function processToExcel(id: "csv-to-excel" | "json-to-excel", files: FileItem[], progress: (ratio: number) => void) {
  const names = batchBaseNames(files.map(file => file.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    try {
      if (item.size > maxBytes) throw Error("Choose a file up to 10 MB.");
      const text = await item.file.text();
      const csv = id === "csv-to-excel";
      const rows = csv ? csvRows(text, item.name) : jsonRows(text);
      const blob = workbook(rows, csv);
      results.push({ id: crypto.randomUUID(), name: names[i] + ".xlsx", blob, size: blob.size, originalSize: item.size });
    } catch (error) {
      throw Error(item.name + " — " + (error instanceof Error ? error.message : "Could not create workbook."));
    }
    progress((i + 1) / files.length);
  }
  return results;
}
