import { parseCsv } from "@/lib/doc-render/tables";

import { jsonErrorAt } from "./json-where";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };

const isObject = (v: unknown): v is JsonObject => typeof v === "object" && v !== null && !Array.isArray(v);

/** Header names a person can read, each one once: blanks get their column number, repeats a suffix. */
export function headerNames(cells: string[], width: number): string[] {
  const seen = new Map<string, number>();
  return Array.from({ length: width }, (_, i) => {
    const base = cells[i]?.trim() || `column ${i + 1}`;
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}_${n}`;
  });
}

const PLAIN_NUMBER = /^-?(0|[1-9]\d*)(\.\d+)?$/;

/** A cell becomes a number or true/false only when writing it back gives the same text. */
function typed(cell: string): Json {
  if (cell === "true") return true;
  if (cell === "false") return false;
  if (PLAIN_NUMBER.test(cell)) {
    const n = Number(cell);
    if (String(n) === cell) return n;
  }
  return cell;
}

export function csvToJson(text: string): { json: string; rows: number; columns: number } {
  const table = parseCsv(text).filter((row) => row.some((cell) => cell !== ""));
  if (table.length === 0) throw new Error("This CSV has no rows.");
  const [head, ...body] = table;
  const width = Math.max(...table.map((row) => row.length));
  const keys = headerNames(head, width);
  const records = body.map((row) => Object.fromEntries(keys.map((key, i) => [key, typed(row[i] ?? "")])));
  return { json: `${JSON.stringify(records, null, 2)}\n`, rows: records.length, columns: width };
}

/** The list of records in a JSON value: a list, the one list of objects inside a wrapper, or the object itself. */
export function recordsOf(value: Json): JsonObject[] {
  if (Array.isArray(value)) return value.map((item) => (isObject(item) ? item : { value: item }));
  if (isObject(value)) {
    const lists = Object.values(value).filter(
      (v): v is JsonObject[] => Array.isArray(v) && v.length > 0 && v.every(isObject),
    );
    return lists.length === 1 ? lists[0] : [value];
  }
  return [{ value }];
}

/** Nested objects become "a.b" columns. Lists stay JSON, so they can be read back. */
function flatten(record: JsonObject, prefix = "", out: Record<string, string | number | boolean> = Object.create(null)) {
  for (const [key, v] of Object.entries(record)) {
    const name = prefix ? `${prefix}.${key}` : key;
    if (isObject(v) && Object.keys(v).length > 0) flatten(v, name, out);
    else if (v === null) out[name] = "";
    else if (typeof v === "object") out[name] = JSON.stringify(v);
    else out[name] = v;
  }
  return out;
}

export const quote = (s: string) => (/[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

function parseJson(text: string): Json {
  function parse(input: string): Json {
    return JSON.parse(input, (_key, value, context?: { source?: string }) => {
      if (typeof value === "number" && !Number.isSafeInteger(value) && Number.isInteger(value)) {
        return context?.source ?? String(value);
      }
      return value;
    });
  }
  const src = text.replace(/^\uFEFF/, "");
  try {
    return parse(src);
  } catch (error) {
    // JSON Lines: one record on each line.
    const lines = src.split(/\r?\n/).filter((line) => line.trim());
    if (lines.length > 1) {
      try {
        return lines.map((line) => parse(line));
      } catch {
        // Fall through to the first error, which points at the real place.
      }
    }
    const at = jsonErrorAt(src);
    const detail = at ? `The first mistake is at line ${at.line}, column ${at.column}.` : error instanceof Error ? error.message : "";
    throw new Error(`This file is not valid JSON. ${detail}`.trim());
  }
}

export function jsonTable(text: string) {
  const records = recordsOf(parseJson(text)).map((record) => flatten(record));
  if (records.length === 0) throw new Error("This JSON has no records to put in rows.");
  const columns: string[] = [];
  const known = new Set<string>();
  for (const record of records) {
    for (const key of Object.keys(record)) {
      if (!known.has(key)) {
        known.add(key);
        columns.push(key);
      }
    }
  }
  return { columns, records };
}

/** CSV with a byte order mark and CRLF, the way Excel reads UTF-8 correctly. */
export function jsonToCsv(text: string): { csv: string; rows: number; columns: number } {
  const { columns, records } = jsonTable(text);
  const lines = [columns, ...records.map((r) => columns.map((c) => String(r[c] ?? "")))].map((row) => row.map(quote).join(","));
  return { csv: `\uFEFF${lines.join("\r\n")}\r\n`, rows: records.length, columns: columns.length };
}
