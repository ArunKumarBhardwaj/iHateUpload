import { createCRC32, createMD5, createSHA1, createSHA256, createSHA512 } from "hash-wasm";

export type Algorithm = "SHA-256" | "SHA-1" | "SHA-512" | "MD5" | "CRC32";
/** The order people look for them: SHA-256 is what download pages print most. */
export const ALGORITHMS: Algorithm[] = ["SHA-256", "SHA-1", "SHA-512", "MD5", "CRC32"];
export type Digests = Record<Algorithm, string>;

/** Read in slices so a 5 GB disk image never sits in memory whole. */
const SLICE = 8 * 1024 * 1024;

export async function digestsOf(file: Blob, onProgress: (ratio: number) => void = () => {}): Promise<Digests> {
  const hashers = await Promise.all([createSHA256(), createSHA1(), createSHA512(), createMD5(), createCRC32()]);
  for (const h of hashers) h.init();
  for (let at = 0; at < file.size; at += SLICE) {
    const bytes = new Uint8Array(await file.slice(at, at + SLICE).arrayBuffer());
    for (const h of hashers) h.update(bytes);
    onProgress(Math.min(1, (at + SLICE) / file.size));
  }
  const out = hashers.map((h) => h.digest("hex"));
  return Object.fromEntries(ALGORITHMS.map((name, i) => [name, out[i]])) as Digests;
}

/** Download pages print checksums in upper case, with spaces, or as "sha256:abc…". */
export function normalizeDigest(text: string): string {
  return text.trim().replace(/^[a-z0-9-]+:/i, "").replace(/[\s:-]/g, "").toLowerCase();
}

/** Which of the file's checksums equals the one pasted, if any. */
export function matchDigest(digests: Digests, expected: string): Algorithm | null {
  const want = normalizeDigest(expected);
  if (!want) return null;
  return ALGORITHMS.find((name) => digests[name] === want) ?? null;
}

export function checksumReport(
  files: { name: string; size: number; digests: Digests }[],
  expected: string,
): string {
  const lines: string[] = [];
  const want = normalizeDigest(expected);
  if (want) {
    const hits = files.flatMap((f) => {
      const algo = matchDigest(f.digests, want);
      return algo ? [`the ${algo} of ${f.name}`] : [];
    });
    lines.push(
      hits.length > 0
        ? `MATCH: the checksum you pasted is ${hits.join(", and ")}.`
        : `NO MATCH: the checksum you pasted is not any checksum of ${files.length === 1 ? "this file" : "these files"}. The file may be damaged, changed, or a different version.`,
      "",
    );
  }
  for (const f of files) {
    lines.push(`${f.name} (${f.size.toLocaleString("en-US")} bytes)`);
    for (const name of ALGORITHMS) lines.push(`${name.padEnd(8)} ${f.digests[name]}`);
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
