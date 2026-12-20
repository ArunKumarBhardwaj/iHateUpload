/**
 * Split a CSV into parts of so many rows, the header row on top of each. Rows are cut from the
 * original text, never re-written, so quoting, separators and line endings stay exactly as they were.
 */

export const MAX_PARTS = 1000;

/** Where each record starts, skipping line breaks inside quoted cells. */
function recordStarts(text: string, from: number): number[] {
  const starts: number[] = [];
  let quoted = false;
  let start = from;
  for (let i = from; i < text.length; i++) {
    const c = text[i];
    if (c === '"') quoted = !quoted;
    else if (!quoted && (c === "\n" || c === "\r")) {
      if (c === "\r" && text[i + 1] === "\n") i++;
      starts.push(start);
      start = i + 1;
    }
  }
  if (start < text.length) starts.push(start);
  return starts;
}

export function splitCsv(text: string, rowsPerPart: number): { parts: string[]; rows: number } {
  const bom = text.startsWith("\uFEFF") ? "\uFEFF" : "";
  const body = text.slice(bom.length);
  const starts = recordStarts(body, 0);
  const end = (k: number) => (k + 1 < starts.length ? starts[k + 1] : body.length);
  // A record that is only its line break is a blank line: not a row.
  const records = starts
    .map((s, k) => body.slice(s, end(k)))
    .filter((r) => r.replace(/[\r\n]+$/, "").length > 0);
  if (records.length === 0) throw new Error("is empty");
  const newline = /\r\n/.test(body) ? "\r\n" : "\n";
  const line = (r: string) => (/[\r\n]$/.test(r) ? r : r + newline);
  const header = line(records[0]);
  const rows = records.slice(1);
  if (rows.length === 0) throw new Error("has only a header row, so there is nothing to split");
  const size = Math.max(1, Math.floor(rowsPerPart));
  const count = Math.ceil(rows.length / size);
  if (count > MAX_PARTS) {
    throw new Error(`would make ${count.toLocaleString("en-US")} files. Pick at least ${Math.ceil(rows.length / MAX_PARTS).toLocaleString("en-US")} rows per file`);
  }
  const parts: string[] = [];
  for (let p = 0; p < count; p++) parts.push(bom + header + rows.slice(p * size, (p + 1) * size).map(line).join(""));
  return { parts, rows: rows.length };
}
