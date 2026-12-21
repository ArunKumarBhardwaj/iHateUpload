import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";

import { compressGif, type CompressGifSettings } from "./compress";

const breathe = () => new Promise<void>((resolve) => setTimeout(resolve));

export async function processCompressGif(
  files: FileItem[],
  onProgress: (ratio: number) => void,
  settings: CompressGifSettings,
): Promise<ResultItem[]> {
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    const bytes = new Uint8Array(await item.file.arrayBuffer());
    let made;
    try {
      made = await compressGif(bytes, settings, (r) => onProgress((i + r) / files.length), breathe);
    } catch (error) {
      throw new Error(`${item.name} ${error instanceof Error ? error.message : "could not be read"}.`);
    }
    const frames = made.framesOut === made.framesIn
      ? `${made.framesOut} frame${made.framesOut === 1 ? "" : "s"}`
      : `${made.framesOut} of ${made.framesIn} frames`;
    const smaller = made.bytes.length < item.size;
    // Never hand back a bigger file: an already well-packed GIF is returned as it was.
    const blob = smaller
      ? new Blob([made.bytes], { type: "image/gif" })
      : new Blob([bytes], { type: "image/gif" });
    results.push({
      id: crypto.randomUUID(),
      name: `${bases[i]}.gif`,
      size: blob.size,
      blob,
      originalSize: item.size,
      note: smaller
        ? `${frames}, ${made.width} × ${made.height}.`
        : "This GIF is already packed tighter than this setting can make it. Try Strong, a smaller size or dropping frames.",
    });
  }
  onProgress(1);
  return results;
}
