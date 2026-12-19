import { Archive } from "libarchive.js";

import { result, typeOf } from "@/lib/file-tools/process";
import { uniqueName } from "@/lib/file-tools/zip";
import type { FileItem, ResultItem } from "@/lib/job";
import { ARCHIVE_DIR } from "@/lib/wasm-assets";

import { ArchiveError, openArchive } from "./open";

// Our own copy of the worker and its WASM (found next to it), never a CDN.
Archive.init({ workerUrl: `${ARCHIVE_DIR}/worker-bundle.js` });

export async function processExtractArchive(files: FileItem[], onProgress: (ratio: number) => void): Promise<ResultItem[]> {
  const taken = new Set<string>();
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    let opened;
    try {
      opened = await openArchive(Archive, item.file);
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
