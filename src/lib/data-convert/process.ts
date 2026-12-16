import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";

import { csvToJson, jsonToCsv } from "./csv-json";

/** Past this, the text is a download only: a huge block of text would freeze the page. */
const PREVIEW_LIMIT = 200_000;

async function convert(
  files: FileItem[],
  onProgress: (ratio: number) => void,
  ext: string,
  type: string,
  run: (text: string) => { text: string; note: string },
): Promise<ResultItem[]> {
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    let out: { text: string; note: string };
    try {
      out = run(await item.file.text());
    } catch (error) {
      throw new Error(`${item.name}: ${error instanceof Error ? error.message : "could not be read."}`);
    }
    const blob = new Blob([out.text], { type });
    results.push({
      id: crypto.randomUUID(),
      name: `${bases[i]}.${ext}`,
      size: blob.size,
      blob,
      originalSize: item.size,
      note: out.note,
      previewText: files.length === 1 && out.text.length <= PREVIEW_LIMIT ? out.text.replace(/^\uFEFF/, "") : undefined,
    });
    onProgress((i + 1) / files.length);
  }
  return results;
}

const count = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;

export function processCsvToJson(files: FileItem[], onProgress: (ratio: number) => void) {
  return convert(files, onProgress, "json", "application/json", (text) => {
    const { json, rows, columns } = csvToJson(text);
    return { text: json, note: `${count(rows, "record")}, ${count(columns, "field")} each.` };
  });
}

export function processJsonToCsv(files: FileItem[], onProgress: (ratio: number) => void) {
  return convert(files, onProgress, "csv", "text/csv", (text) => {
    const { csv, rows, columns } = jsonToCsv(text);
    return { text: csv, note: `${count(rows, "row")}, ${count(columns, "column")}. Opens in Excel with accents and symbols intact.` };
  });
}
