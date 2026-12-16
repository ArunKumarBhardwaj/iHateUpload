import type { FileItem, ResultItem } from "@/lib/job";
import type { ToolOptions } from "@/lib/tool-options";

import { checksumReport, digestsOf, type Digests } from "./checksum";

export async function processFileChecksum(
  files: FileItem[],
  onProgress: (ratio: number) => void,
  options: ToolOptions,
): Promise<ResultItem[]> {
  const expected = options.kind === "checksum" ? options.expected : "";
  const total = files.reduce((sum, f) => sum + f.size, 0) || 1;
  let done = 0;
  const rows: { name: string; size: number; digests: Digests }[] = [];
  for (const item of files) {
    const digests = await digestsOf(item.file, (ratio) => onProgress((done + ratio * item.size) / total));
    done += item.size;
    rows.push({ name: item.name, size: item.size, digests });
  }
  const report = checksumReport(rows, expected);
  const blob = new Blob([report], { type: "text/plain" });
  const name = files.length === 1 ? `${files[0].name}-checksums.txt` : "checksums.txt";
  return [
    {
      id: crypto.randomUUID(),
      name,
      size: blob.size,
      blob,
      originalSize: done,
      previewText: report,
    },
  ];
}
