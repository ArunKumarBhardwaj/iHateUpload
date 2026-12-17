export type Table = { headers: string[]; rows: string[][] };
export type Sort = { column: number; descending: boolean };
export const maxBytes = 10 * 1024 * 1024;

function detectDelimiter(text: string) {
  const counts = new Map([
    ["\t", 0],
    [",", 0],
    [";", 0],
  ]);
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    if (quoted) continue;
    if (ch === "\r" || ch === "\n") break;
    if (counts.has(ch)) counts.set(ch, counts.get(ch)! + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0][0];
}

export function parseTable(input: string, delimiter = "", hasHeader = true): Table {
  const text = input.replace(/^\uFEFF/, "");
  if (!text.trim()) throw new Error("Choose a file or paste some data first.");
  if (text.length > maxBytes) throw new Error("Use a file up to 10 MB.");
  if (text.includes("\0")) throw new Error("Save your data as UTF-8 CSV or TSV first.");
  const separator = delimiter || detectDelimiter(text);
  const rows: string[][] = [];
  let width = 0;
  let i = 0;
  while (i < text.length) {
    const row: string[] = [];
    for (;;) {
      let value: string;
      if (text[i] === '"') {
        const start = ++i;
        while (i < text.length) {
          if (text[i] !== '"') i++;
          else if (text[i + 1] === '"') i += 2;
          else break;
        }
        if (i === text.length) throw new Error(`Missing closing quote in row ${rows.length + 1}.`);
        value = text.slice(start, i++).replaceAll('""', '"');
        if (i < text.length && ![separator, "\r", "\n"].includes(text[i])) {
          throw new Error(`Check the delimiter or quotes in row ${rows.length + 1}.`);
        }
      } else {
        const start = i;
        while (i < text.length && text[i] !== separator && text[i] !== "\r" && text[i] !== "\n") i++;
        value = text.slice(start, i);
      }
      row.push(value);
      if (row.length > 500) throw new Error("Open up to 500 columns at a time.");
      if (text[i] !== separator) break;
      i++;
    }
    if (text[i] === "\r") i++;
    if (text[i] === "\n") i++;
    rows.push(row);
    width = Math.max(width, row.length);
    if (width * rows.length > 1_000_000 || rows.length > 100_000 + Number(hasHeader)) {
      throw new Error("Split this table into parts under 100,000 rows and one million cells.");
    }
  }
  const headers = hasHeader ? rows.shift()! : [];
  while (headers.length < width) headers.push(`Column ${headers.length + 1}`);
  for (const row of rows) while (row.length < width) row.push("");
  return { headers, rows };
}

export function visibleRows(rows: string[][], search: string, sort: Sort | null) {
  const query = search.toLowerCase();
  const indexes: number[] = [];
  rows.forEach((row, i) => {
    if (!query || row.some((cell) => cell.toLowerCase().includes(query))) indexes.push(i);
  });
  if (sort) {
    const { column, descending } = sort;
    const numeric = indexes.every((i) => !rows[i][column].trim() || Number.isFinite(Number(rows[i][column])));
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    indexes.sort((a, b) => {
      const x = rows[a][column],
        y = rows[b][column];
      if (!x.trim() || !y.trim()) return Number(!x.trim()) - Number(!y.trim());
      return (descending ? -1 : 1) * (numeric ? Number(x) - Number(y) : collator.compare(x, y));
    });
  }
  return indexes;
}

export function removeDuplicates(rows: string[][]) {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = JSON.stringify(row);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function jsonKeys(headers: string[]) {
  const counts = new Map<string, number>();
  const used = new Set<string>();
  return headers.map((header, i) => {
    const base = header || `Column ${i + 1}`;
    let key = base;
    let n = counts.get(base) ?? 1;
    while (used.has(key)) key = `${base}_${++n}`;
    used.add(key);
    counts.set(base, n);
    return key;
  });
}

export function exportTable({ headers, rows }: Table, format: "csv" | "tsv" | "json") {
  if (format === "json") {
    const keys = jsonKeys(headers);
    if (JSON.stringify(keys).length * rows.length > 40_000_000) {
      throw new Error("These column names make the JSON too large. Shorten them or download CSV.");
    }
    const objects = rows.map((row) =>
      JSON.stringify(Object.fromEntries(keys.map((key, i) => [key, row[i]]))),
    );
    return "[" + objects.join(",\n") + "]";
  }
  const separator = format === "csv" ? "," : "\t";
  const line = (row: string[]) =>
    row
      .map((cell) => (/[",;\r\n\t]/.test(cell) ? '"' + cell.replaceAll('"', '""') + '"' : cell))
      .join(separator);
  return "\uFEFF" + [line(headers), ...rows.map(line)].join("\r\n") + "\r\n";
}
