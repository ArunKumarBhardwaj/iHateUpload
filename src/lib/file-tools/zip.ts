import { unzipSync, zip, type Zippable } from "fflate";
import JSZip from "jszip";

export type ZipLevel = 0 | 6 | 9;

/** Two files with one name must not replace each other: "a.txt", "a (2).txt". */
export function uniqueName(name: string, taken: Set<string>): string {
  const dot = name.lastIndexOf(".");
  const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
  let next = name;
  for (let n = 2; taken.has(next.toLowerCase()); n++) next = `${stem} (${n})${ext}`;
  taken.add(next.toLowerCase());
  return next;
}

/** Formats that are already packed; squeezing them again only costs time. */
const PACKED = /\.(zip|jpe?g|png|webp|gif|heic|mp[34]|m4a|mov|7z|rar|gz|docx|xlsx|pptx|enc)$/i;

export function makeZip(files: { name: string; data: Uint8Array }[], level: ZipLevel): Promise<Uint8Array> {
  const taken = new Set<string>();
  const entries: Zippable = {};
  for (const file of files) {
    entries[uniqueName(file.name.replace(/[\\/]/g, "_"), taken)] = [
      file.data,
      { level: PACKED.test(file.name) ? 0 : level },
    ];
  }
  return new Promise((resolve, reject) =>
    zip(entries, (error, data) => (error ? reject(error) : resolve(data))),
  );
}

/** More than this unpacked would take the tab down, so it is refused up front. */
export const MAX_UNPACKED = 2 * 1024 ** 3;
const TOO_BIG = "unpacks to more than 2 GB, too much for a browser tab";

/** Entry paths come from a stranger's file: no drive letters, no climbing out of the folder. */
export function safePath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .split("/")
    .map((part) => part.replace(/[\u0000-\u001f:*?"<>|]/g, "_").trim())
    .filter((part) => part && part !== "." && part !== "..")
    .join("/");
}

/** A ZIP can lie about its sizes, so the bytes are counted as they come out. */
function unpack(entry: JSZip.JSZipObject, room: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const chunks: Uint8Array[] = [];
    let size = 0;
    // Not in JSZip's types, but documented: https://stuk.github.io/jszip/documentation/api_zipobject/internal_stream.html
    const stream = (
      entry as unknown as { internalStream(type: "uint8array"): JSZip.JSZipStreamHelper<Uint8Array> }
    ).internalStream("uint8array");
    stream.on("data", (chunk) => {
      size += chunk.length;
      if (size > room) {
        stream.pause();
        reject(new Error(TOO_BIG));
      } else chunks.push(chunk);
    });
    stream.on("error", () => reject(new Error("is damaged")));
    stream.on("end", () => {
      const out = new Uint8Array(size);
      let at = 0;
      for (const chunk of chunks) {
        out.set(chunk, at);
        at += chunk.length;
      }
      resolve(out);
    });
    stream.resume();
  });
}

/** What openZip throws for a locked ZIP; Extract ZIP then hands it to 7-Zip if a password was typed. */
export const ZIP_LOCKED = "is locked with a password. Type it in Password and try again";

export const JUNK = /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$)/i;

export async function openZip(
  data: Uint8Array,
  onProgress?: (ratio: number) => void,
  limit = MAX_UNPACKED,
): Promise<{ name: string; data: Uint8Array }[]> {
  let unpacked = 0;
  try {
    unzipSync(data, {
      filter: (entry) => {
        unpacked += entry.originalSize;
        return false;
      },
    });
  } catch {
    throw new Error("is not a ZIP, or it is damaged");
  }
  if (unpacked > limit) throw new Error(TOO_BIG);

  let archive: JSZip;
  try {
    archive = await JSZip.loadAsync(data);
  } catch (error) {
    const locked = error instanceof Error && /encrypt/i.test(error.message);
    throw new Error(locked ? ZIP_LOCKED : "is not a ZIP, or it is damaged");
  }
  const entries = Object.values(archive.files).filter((e) => !e.dir && !JUNK.test(e.name));
  const taken = new Set<string>();
  let used = 0;
  const out: { name: string; data: Uint8Array }[] = [];
  for (const entry of entries) {
    const name = safePath(entry.name);
    if (!name) continue;
    const file = await unpack(entry, limit - used);
    used += file.length;
    out.push({ name: uniqueName(name, taken), data: file });
    onProgress?.(out.length / entries.length);
  }
  if (out.length === 0) throw new Error("has no files in it");
  return out;
}
