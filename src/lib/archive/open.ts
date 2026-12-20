import { safePath } from "@/lib/file-tools/zip";

/** The part of libarchive.js this needs; the browser and Node builds both have it. */
export type ArchiveModule = {
  open(file: File): Promise<{
    hasEncryptedData(): Promise<boolean | null>;
    extractFiles(): Promise<unknown>;
    close?(): Promise<void>;
  }>;
};

export class ArchiveError extends Error {
  constructor(
    readonly reason: "password" | "wrong-password" | "unreadable" | "too-big" | "empty",
    message: string,
  ) {
    super(message);
  }
}

/** Same cap as Extract ZIP: an archive can claim small and unpack huge. */
export const MAX_UNPACKED = 2 * 1024 * 1024 * 1024;

/** One file out of an archive, read only when it is wanted. */
export type Unpacked = { path: string; size: number; bytes: () => Promise<Uint8Array> };

/**
 * The second reader, 7-Zip: it opens locked RAR, 7z and ZIP, and some archives libarchive cannot.
 * `password` is null when the person typed none.
 */
export type OpenLocked = (file: File, password: string | null, limit: number) => Promise<Unpacked[]>;

/** extractFiles gives folders as nested objects with File leaves; flatten to clean paths. */
function flatten(node: unknown, prefix: string, out: Unpacked[]) {
  if (node instanceof File) {
    out.push({ path: prefix, size: node.size, bytes: async () => new Uint8Array(await node.arrayBuffer()) });
    return;
  }
  if (node && typeof node === "object") {
    for (const [name, child] of Object.entries(node)) flatten(child, prefix ? `${prefix}/${name}` : name, out);
  }
}

const at = (b: Uint8Array, offset: number, sig: number[]) => sig.every((v, i) => b[offset + i] === v);
const ascii = (t: string) => [...t].map((c) => c.charCodeAt(0));

/**
 * libarchive crashes inside WASM on some garbage, so check the first bytes ourselves.
 * Covers what the tool accepts: RAR, 7z, tar, gzip, bzip2, xz, zstd, ZIP, CAB and ISO.
 */
export function looksLikeArchive(head: Uint8Array): boolean {
  return (
    at(head, 0, ascii("Rar!\x1a\x07")) ||
    at(head, 0, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]) ||
    at(head, 0, [0x1f, 0x8b]) ||
    at(head, 0, ascii("BZh")) ||
    at(head, 0, [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00]) ||
    at(head, 0, [0x28, 0xb5, 0x2f, 0xfd]) ||
    at(head, 0, [0x50, 0x4b, 0x03, 0x04]) ||
    at(head, 0, ascii("MSCF")) ||
    at(head, 257, ascii("ustar")) ||
    [0x8001, 0x8801, 0x9001].some((o) => at(head, o, ascii("CD001")))
  );
}

/** Enough bytes to see every signature above, ISO's included. */
export const SNIFF_BYTES = 0x9010;

const unreadable = () => new ArchiveError("unreadable", "is not an archive this tool can open, or it is damaged");

const locked = () => new ArchiveError("password", "is locked with a password. Type it in Password and try again");

/**
 * libarchive reads the archive unless a password was typed. A locked archive with no password is
 * stopped there; anything libarchive cannot read, or finds no files in, gets a second try with 7-Zip.
 */
export async function openArchive(
  lib: ArchiveModule,
  file: File,
  { password = "", openLocked, limit = MAX_UNPACKED }: { password?: string; openLocked: OpenLocked; limit?: number },
): Promise<{ name: string; data: Uint8Array }[]> {
  if (!looksLikeArchive(new Uint8Array(await file.slice(0, SNIFF_BYTES).arrayBuffer()))) throw unreadable();
  if (password) return unpack(await openLocked(file, password, limit), limit);
  let tree: unknown;
  let archive: Awaited<ReturnType<ArchiveModule["open"]>> | undefined;
  let fallback = false;
  try {
    archive = await lib.open(file);
    if (await archive.hasEncryptedData()) throw locked();
    tree = await archive.extractFiles();
  } catch (error) {
    if (error instanceof ArchiveError) throw error;
    fallback = true;
  } finally {
    // Each open starts a worker holding the whole archive; let it go once the files are out.
    await archive?.close?.().catch(() => {});
  }
  const found: Unpacked[] = [];
  flatten(tree, "", found);
  // libarchive skips the locked files of a RAR 5 without a word, so nothing found earns a second look too.
  if (fallback || found.length === 0) return unpack(await openLocked(file, null, limit), limit);
  return unpack(found, limit);
}

/** Clean paths, the size cap and the empty check, the same for both readers. */
export async function unpack(found: Unpacked[], limit: number) {
  const files = found.map((f) => ({ ...f, path: safePath(f.path) })).filter((f) => f.path);
  if (files.length === 0) throw new ArchiveError("empty", "has no files in it, or it is damaged");
  let total = 0;
  const out: { name: string; data: Uint8Array }[] = [];
  for (const f of files) {
    total += f.size;
    if (total > limit) throw new ArchiveError("too-big", "unpacks to more than this tab can hold");
    out.push({ name: f.path, data: await f.bytes() });
  }
  return out;
}
