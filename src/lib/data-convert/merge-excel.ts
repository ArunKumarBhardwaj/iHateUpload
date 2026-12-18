import * as XLSX from "xlsx";
import { visibleSheetNames } from "@/lib/doc-render/excel";
import type { FileItem, ResultItem } from "@/lib/job";

function sheetName(title: string, used: Set<string>) {
  const base = title.replace(/[\\/?*:[\]']/g, "-").trim() || "Sheet";
  for (let i = 1; ; i++) {
    const suffix = i === 1 ? "" : " (" + i + ")";
    const name = base.slice(0, 31 - suffix.length) + suffix;
    if (!used.has(name.toLowerCase())) {
      used.add(name.toLowerCase());
      return name;
    }
  }
}

export async function mergeExcel(files: FileItem[], progress: (ratio: number) => void): Promise<ResultItem[]> {
  if (files.length < 2) throw Error("Add at least two spreadsheets.");
  const book = XLSX.utils.book_new();
  const used = new Set(["__proto__"]);
  let remaining = 500_000;
  for (const [index, file] of files.entries()) {
    const input = XLSX.read(await file.file.arrayBuffer(), { cellNF: true, sheetStubs: true });
    const names = visibleSheetNames(input);
    if (!names.length) throw Error(file.name + " has no visible sheets.");
    for (const name of names) {
      const source = input.Sheets[name];
      const sheet: XLSX.WorkSheet = {};
      if (source["!ref"]) {
        const range = XLSX.utils.decode_range(source["!ref"]);
        remaining -= (range.e.r - range.s.r + 1) * (range.e.c - range.s.c + 1);
        if (remaining < 0) throw Error("Merge up to 500,000 cells at a time.");
        sheet["!ref"] = source["!ref"];
      }
      for (const key of Object.keys(source)) {
        if (key.startsWith("!")) continue;
        const cell = source[key];
        if (cell.f && cell.v == null) throw Error(file.name + " has a formula without a saved value in " + name + "!" + key + ". Recalculate and save it first.");
        if (cell.v == null) continue;
        // Keep Excel serial dates independent of the browser time zone.
        const date1904 = input.Workbook?.WBProps?.date1904 && cell.t === "n" &&
          cell.v >= 1 && XLSX.SSF.is_date(String(cell.z));
        sheet[key] = { t: cell.t, v: date1904 ? cell.v + 1462 : cell.v, z: cell.z };
      }
      const base = file.name.replace(/\.[^.]+$/, "");
      XLSX.utils.book_append_sheet(book, sheet, sheetName(names.length === 1 ? base : base + " - " + name, used));
    }
    progress((index + 1) / files.length);
  }
  const blob = new Blob([XLSX.write(book, { type: "array", bookType: "xlsx", compression: true })], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  return [{ id: crypto.randomUUID(), name: "merged.xlsx", blob, size: blob.size,
    originalSize: files.reduce((total, file) => total + file.size, 0), note: book.SheetNames.length + " sheets with saved values." }];
}
