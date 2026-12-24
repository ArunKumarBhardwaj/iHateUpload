import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";
import type { ToolOptions } from "@/lib/tool-options";

import { csvToJson, jsonToCsv } from "./csv-json";
import { mergeCsv } from "./merge-csv";
import { splitCsv } from "./split-csv";
import { jsonToXml, xmlToJson } from "./xml-json";
import { jsonToYaml, yamlToJson } from "./yaml-json";

/** Past this, the text is a download only: a huge block of text would freeze the page. */
const PREVIEW_LIMIT = 200_000;

export async function convert(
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

export function processYamlToJson(files: FileItem[], onProgress: (ratio: number) => void) {
  return convert(files, onProgress, "json", "application/json", (text) => {
    const { json, documents } = yamlToJson(text);
    return { text: json, note: documents > 1 ? `${documents} documents, kept in order as one JSON list.` : "Comments are left out: JSON has no place for them." };
  });
}

export function processJsonToYaml(files: FileItem[], onProgress: (ratio: number) => void) {
  return convert(files, onProgress, "yaml", "application/yaml", (text) => ({
    text: jsonToYaml(text).yaml,
    note: "Words like yes, on and dates are quoted, so every YAML reader gets the same values back.",
  }));
}

export function processXmlToJson(files: FileItem[], onProgress: (ratio: number) => void) {
  return convert(files, onProgress, "json", "application/json", (text) => {
    const { json, root } = xmlToJson(text);
    return { text: json, note: `<${root}> is the top key. Attributes start with @; values stay text, as in the XML.` };
  });
}

export function processJsonToXml(files: FileItem[], onProgress: (ratio: number) => void) {
  return convert(files, onProgress, "xml", "application/xml", (text) => {
    const { xml, renamed } = jsonToXml(text);
    const shown = renamed.slice(0, 3).map((k) => `"${k}"`).join(", ");
    return {
      text: xml,
      note: renamed.length
        ? `${renamed.length} key${renamed.length === 1 ? "" : "s"} could not be a tag name and ${renamed.length === 1 ? "was" : "were"} made safe: ${shown}${renamed.length > 3 ? " and more" : ""}.`
        : "Keys starting with @ became attributes; lists repeat their tag.",
    };
  });
}

export async function processSplitCsv(files: FileItem[], onProgress: (ratio: number) => void, options: ToolOptions): Promise<ResultItem[]> {
  const rows = options.kind === "split-csv" ? options.rows : 1000;
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    let split: ReturnType<typeof splitCsv>;
    try {
      split = splitCsv(await item.file.text(), rows);
    } catch (error) {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be read"}.`);
    }
    const ext = /\.tsv$/i.test(item.name) ? "tsv" : "csv";
    const width = String(split.parts.length).length;
    split.parts.forEach((part, k) => {
      const blob = new Blob([part], { type: ext === "tsv" ? "text/tab-separated-values" : "text/csv" });
      results.push({
        id: crypto.randomUUID(),
        name: `${bases[i]}-part-${String(k + 1).padStart(Math.max(2, width), "0")}.${ext}`,
        size: blob.size,
        blob,
        originalSize: k === 0 ? item.size : 0,
        note: k === 0 ? `${count(split.rows, "row")} in ${count(split.parts.length, "file")}, the header on each.` : undefined,
      });
    });
    onProgress((i + 1) / files.length);
  }
  return results;
}

const safeSheet = (name: string) => name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "sheet";

export async function processExcelToCsv(files: FileItem[], onProgress: (ratio: number) => void): Promise<ResultItem[]> {
  const { excelToCsv } = await import("./excel");
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    const sheets = await excelToCsv(await item.file.arrayBuffer()).catch((error: unknown) => {
      throw new Error(`${item.name}: ${error instanceof Error ? error.message : "could not be read."}`);
    });
    for (const { sheet, csv } of sheets) {
      const blob = new Blob([csv], { type: "text/csv" });
      results.push({
        id: crypto.randomUUID(),
        name: sheets.length === 1 ? `${bases[i]}.csv` : `${bases[i]}-${safeSheet(sheet)}.csv`,
        size: blob.size,
        blob,
        originalSize: item.size,
        note: sheets.length > 1 ? `Sheet "${sheet}"` : undefined,
      });
    }
    onProgress((i + 1) / files.length);
  }
  if (results.length === 1) {
    const text = (await results[0].blob.text()).replace(/^\uFEFF/, "");
    if (text.length <= PREVIEW_LIMIT) results[0].previewText = text;
  }
  return results;
}

export async function processExcelToJson(files: FileItem[], onProgress: (ratio: number) => void): Promise<ResultItem[]> {
  const { excelToJson } = await import("./excel");
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    const json = await excelToJson(await item.file.arrayBuffer()).catch((error: unknown) => {
      throw new Error(`${item.name}: ${error instanceof Error ? error.message : "could not be read."}`);
    });
    const blob = new Blob([json], { type: "application/json" });
    results.push({
      id: crypto.randomUUID(),
      name: `${bases[i]}.json`,
      size: blob.size,
      blob,
      originalSize: item.size,
      previewText: files.length === 1 && json.length <= PREVIEW_LIMIT ? json : undefined,
    });
    onProgress((i + 1) / files.length);
  }
  return results;
}

export async function processMergeCsv(files: FileItem[], onProgress: (ratio: number) => void, options: ToolOptions): Promise<ResultItem[]> {
  const inputs = [];
  for (const [i, item] of files.entries()) {
    inputs.push({ name: item.name, text: await item.file.text() });
    onProgress(((i + 1) / files.length) * 0.5);
  }
  const merged = mergeCsv(inputs, { fileColumn: options.kind === "merge-csv" && options.fileColumn });
  const blob = new Blob([merged.csv], { type: "text/csv" });
  onProgress(1);
  return [
    {
      id: crypto.randomUUID(),
      name: "merged.csv",
      size: blob.size,
      blob,
      originalSize: files.reduce((sum, f) => sum + f.size, 0),
      note: merged.note,
      previewText: merged.csv.length <= PREVIEW_LIMIT ? merged.csv.replace(/^\uFEFF/, "") : undefined,
    },
  ];
}
