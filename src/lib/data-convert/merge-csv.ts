import { parseCsv } from "@/lib/doc-render/tables";

import { headerNames, quote } from "./csv-json";

export type CsvInput = { name: string; text: string };

/**
 * Stacks CSVs into one. Columns are matched by header name, in the first file's order; a column
 * only a later file has goes on the end, and a file without a column leaves its cells blank.
 * The result is UTF-8 with a byte order mark and CRLF, which Excel opens correctly.
 */
export function mergeCsv(inputs: CsvInput[], { fileColumn = false } = {}): { csv: string; rows: number; columns: number; note: string } {
  const columns: string[] = [];
  const index = new Map<string, number>();
  const rows: string[][] = [];
  const strangers: string[] = [];
  /** How many of the columns each file has; fewer than all means blank cells. */
  const covered: number[] = [];
  const keyOf = (name: string) => name.trim().toLowerCase();
  for (const { name, text } of inputs) {
    const table = parseCsv(text).filter((row) => row.some((cell) => cell.trim() !== ""));
    if (table.length === 0) throw new Error(`${name} is empty`);
    const [head, ...body] = table;
    const width = Math.max(...table.map((row) => row.length));
    const names = headerNames(head, width);
    if (columns.length > 0 && !names.some((n) => index.has(keyOf(n)))) strangers.push(name);
    const at = names.map((n) => {
      const key = keyOf(n);
      if (!index.has(key)) {
        index.set(key, columns.length);
        columns.push(n);
      }
      return index.get(key)!;
    });
    covered.push(new Set(at).size);
    for (const row of body) {
      const out: string[] = [];
      row.forEach((cell, i) => (out[at[i]] = cell));
      rows.push(fileColumn ? [name, ...out] : out);
    }
  }
  const header = fileColumn ? ["file", ...columns] : columns;
  const lines = [header, ...rows].map((row) => Array.from({ length: header.length }, (_, i) => quote(row[i] ?? "")).join(","));
  const notes = [`${rows.length.toLocaleString("en-US")} rows from ${inputs.length} files, ${columns.length} columns.`];
  if (covered.some((n) => n < columns.length)) notes.push("Cells a file did not have are left blank.");
  if (strangers.length > 0) {
    notes.push(`${strangers.join(", ")} shared no column names with the files before, so its columns were added at the end. Check that it has a header row.`);
  }
  return { csv: `\uFEFF${lines.join("\r\n")}\r\n`, rows: rows.length, columns: header.length, note: notes.join(" ") };
}
