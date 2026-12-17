import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

import type { FileItem, ResultItem } from "@/lib/job";
import { formatBytes } from "@/lib/utils";

type Progress = (ratio: number) => void;
const CHUNK = 2 ** 20;

async function readChunk(file: File, offset: number) {
  return new Uint8Array(await file.slice(offset, offset + CHUNK).arrayBuffer());
}

async function digest(file: File, progress: Progress) {
  const hash = sha256.create();
  for (let offset = 0; offset < file.size; offset += CHUNK) {
    const data = await readChunk(file, offset);
    hash.update(data);
    progress((offset + data.length) / file.size);
  }
  return bytesToHex(hash.digest());
}

async function compare(files: FileItem[], progress: Progress) {
  if (files.length !== 2) throw new Error("Choose exactly two files to compare.");
  const [a, b] = files;
  const names = [a, b].map(item => `${item.name} (${item.size} bytes)`).join("\n");
  if (a.size !== b.size) return `Different file sizes.\n\n${names}`;
  for (let offset = 0; offset < a.size; offset += CHUNK) {
    const [left, right] = await Promise.all([readChunk(a.file, offset), readChunk(b.file, offset)]);
    for (let i = 0; i < left.length; i++) {
      if (left[i] !== right[i]) {
        return `Files differ at byte ${offset + i + 1} (counting from 1).\n\n${names}`;
      }
    }
    progress((offset + left.length) / a.size);
  }
  return `Files are identical byte for byte.\n\n${names}`;
}

async function duplicates(files: FileItem[], progress: Progress) {
  if (files.length < 2) throw new Error("Choose at least two files to check.");
  const counts = new Map<number, number>();
  for (const { size } of files) counts.set(size, (counts.get(size) ?? 0) + 1);

  const candidates = files.filter(item => counts.get(item.size)! > 1);
  const total = candidates.reduce((sum, item) => sum + item.size, 0);
  const groups = new Map<string, FileItem[]>();
  let done = 0;
  for (const item of candidates) {
    const hash = await digest(item.file, ratio => progress((done + ratio * item.size) / total));
    done += item.size;
    const group = groups.get(hash) ?? [];
    group.push(item);
    groups.set(hash, group);
  }

  let extra = 0;
  let bytes = 0;
  const sections: string[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    extra += group.length - 1;
    bytes += (group.length - 1) * group[0].size;
    sections.push([
      `Group ${sections.length + 1} · ${group.length} files · ${formatBytes(group[0].size)} each`,
      ...group.map(item => item.file.webkitRelativePath || item.name),
    ].join("\n"));
  }
  if (!extra) return `No duplicates found among ${files.length} files.`;
  const summary = `${extra} extra ${extra === 1 ? "copy" : "copies"} among ${files.length} files · ${formatBytes(bytes)} in duplicate data`;
  return [summary, ...sections].join("\n\n");
}

export async function checkFiles(
  id: NonNullable<ResultItem["previewKind"]>,
  files: FileItem[],
  progress: Progress,
): Promise<ResultItem[]> {
  if (id === "file-hash" && files.length !== 1) throw new Error("Choose one file to hash.");
  const previewText = id === "file-hash"
    ? await digest(files[0].file, progress)
    : id === "file-compare"
      ? await compare(files, progress)
      : await duplicates(files, progress);
  const blob = new Blob([previewText], { type: "text/plain;charset=utf-8" });
  progress(1);
  return [{
    id: crypto.randomUUID(),
    name: id === "file-hash" ? `${files[0].name}.sha256.txt` : `${id}.txt`,
    blob,
    size: blob.size,
    originalSize: files.reduce((sum, item) => sum + item.size, 0),
    previewText,
    previewKind: id,
  }];
}
