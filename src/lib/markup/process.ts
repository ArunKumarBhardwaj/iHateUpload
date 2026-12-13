import type { FileItem, ResultItem } from "@/lib/job";
import type { ToolOptions } from "@/lib/tool-options";

import { markupReady } from "./model";

export async function processMarkup(files: FileItem[], onProgress: (ratio: number) => void, options: ToolOptions): Promise<ResultItem[]> {
  const item = files[0];
  if (options.kind !== "markup" || !options.marks.some(markupReady)) throw new Error("Mark something on the page first.");
  if (!item) throw new Error("Choose a PDF to mark up.");
  onProgress(0.2);
  const { saveMarkup } = await import("./save");
  const bytes = await saveMarkup(await item.file.arrayBuffer(), options);
  const blob = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: "application/pdf" });
  onProgress(1);
  return [{ id: item.id, name: `${item.name.replace(/\.pdf$/i, "")}-annotated.pdf`, size: blob.size, blob, originalSize: item.size }];
}
