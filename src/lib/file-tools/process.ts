/** ZIP and password tools: they take any file, so they know nothing about what is inside. */
import type { FileItem, ResultItem } from "@/lib/job";
import type { ToolOptions } from "@/lib/tool-options";
import { lockFile, unlockFile } from "./crypt";
import { JUNK, makeZip, MAX_UNPACKED, openZip, safePath, uniqueName, ZIP_LOCKED } from "./zip";

type ProgressFn = (ratio: number) => void;

const bytesOf = async (item: FileItem) => new Uint8Array(await item.file.arrayBuffer());

export function result(name: string, data: Uint8Array, type: string, originalSize: number, note?: string): ResultItem {
  const blob = new Blob([data as BlobPart], { type });
  return { id: crypto.randomUUID(), name, size: blob.size, blob, originalSize, note };
}

/** Types that matter for what the results can do next; everything else is just a file. */
const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  svg: "image/svg+xml",
  txt: "text/plain",
  csv: "text/csv",
};
export const typeOf = (name: string) =>
  TYPES[name.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";

export async function processCreateZip(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  if (options.kind !== "create-zip") throw new Error("Create ZIP is missing its settings.");
  const inputs: { name: string; data: Uint8Array }[] = [];
  for (const item of files) {
    inputs.push({ name: item.name, data: await bytesOf(item) });
    onProgress((inputs.length / files.length) * 0.5);
  }
  const zip = await makeZip(inputs, options.level);
  onProgress(1);
  const name = safePath(options.name.replace(/\.zip$/i, "")).replace(/\//g, "_") || "archive";
  const total = files.reduce((sum, f) => sum + f.size, 0);
  return [
    result(`${name}.zip`, zip, "application/zip", total, `${files.length} file${files.length === 1 ? "" : "s"} inside.`),
  ];
}

export async function processExtractZip(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  const password = options.kind === "archive-password" ? options.password : "";
  const taken = new Set<string>();
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    let opened;
    try {
      opened = await openZip(await bytesOf(item), (r) => onProgress((i + r) / files.length)).catch(async (error: unknown) => {
        if (!password || !(error instanceof Error) || error.message !== ZIP_LOCKED) throw error;
        // JSZip cannot decrypt; 7-Zip opens both the old ZipCrypto and AES.
        const [{ unpack }, { openWithSevenZip }] = await Promise.all([import("@/lib/archive/open"), import("@/lib/archive/seven-client")]);
        const found = await openWithSevenZip(item.file, password, MAX_UNPACKED);
        return unpack(found.filter((f) => !JUNK.test(f.path)), MAX_UNPACKED);
      });
    } catch (error) {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be opened"}.`);
    }
    for (const file of opened) {
      results.push(result(uniqueName(file.name, taken), file.data, typeOf(file.name), file.data.length));
    }
  }
  return results;
}

export async function processEncryptFile(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  if (options.kind !== "password-confirm" || !options.password) throw new Error("Choose a password.");
  const taken = new Set<string>();
  const results: ResultItem[] = [];
  for (const item of files) {
    const locked = await lockFile(item.name, await bytesOf(item), options.password);
    results.push(result(uniqueName(`${item.name}.enc`, taken), locked, "application/octet-stream", item.size));
    onProgress(results.length / files.length);
  }
  results[0].note = "Keep the password safe. Nobody, including us, can open this file without it.";
  return results;
}

export async function processDecryptFile(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  if (options.kind !== "password" || !options.password) throw new Error("Type the password.");
  const taken = new Set<string>();
  const results: ResultItem[] = [];
  for (const item of files) {
    let open;
    try {
      open = await unlockFile(await bytesOf(item), options.password);
    } catch (error) {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be opened"}.`);
    }
    const name = safePath(open.name).split("/").pop() || item.name.replace(/\.enc$/i, "");
    results.push(result(uniqueName(name, taken), open.data, typeOf(name), item.size));
    onProgress(results.length / files.length);
  }
  return results;
}
