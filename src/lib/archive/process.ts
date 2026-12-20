import { Archive } from "libarchive.js";

import { result, typeOf } from "@/lib/file-tools/process";
import { uniqueName } from "@/lib/file-tools/zip";
import type { FileItem, ResultItem } from "@/lib/job";
import type { ToolOptions } from "@/lib/tool-options";
import { ARCHIVE_DIR } from "@/lib/wasm-assets";

import { ArchiveError, openArchive } from "./open";
import { openWithSevenZip } from "./seven-client";

// Our own copy of the worker and its WASM (found next to it), never a CDN.
Archive.init({ workerUrl: `${ARCHIVE_DIR}/worker-bundle.js` });

export async function processExtractArchive(
  files: FileItem[],
  onProgress: (ratio: number) => void,
  options: ToolOptions,
): Promise<ResultItem[]> {
  const password = options.kind === "archive-password" ? options.password : "";
  const taken = new Set<string>();
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    let opened;
    try {
      opened = await openArchive(Archive, item.file, { password, openLocked: openWithSevenZip });
    } catch (error) {
      if (error instanceof ArchiveError) throw new Error(`${item.name} ${error.message}.`);
      throw error;
    }
    for (const file of opened) {
      results.push(result(uniqueName(file.name, taken), file.data, typeOf(file.name), file.data.length));
    }
    onProgress((i + 1) / files.length);
  }
  return results;
}
