import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";

import { dataUriOf, dataUriReport } from "./data-uri";

/** Past this the text is a download only: a page with megabytes of Base64 in it stalls. */
const PREVIEW_LIMIT = 200_000;
/** Above this, a data URI costs more than the request it saves. */
const BIG = 100 * 1024;

export async function processImageToBase64(files: FileItem[], onProgress: (ratio: number) => void): Promise<ResultItem[]> {
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    const report = dataUriReport(item.name, item.size, await dataUriOf(item.file));
    const blob = new Blob([report], { type: "text/plain" });
    results.push({
      id: crypto.randomUUID(),
      name: `${bases[i]}-base64.txt`,
      size: blob.size,
      blob,
      originalSize: item.size,
      previewText: files.length === 1 && report.length <= PREVIEW_LIMIT ? report : undefined,
      note:
        item.size > BIG
          ? "Base64 is a third bigger than the file. For pictures this size, a normal image link usually loads faster."
          : undefined,
    });
    onProgress((i + 1) / files.length);
  }
  return results;
}
