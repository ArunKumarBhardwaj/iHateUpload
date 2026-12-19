import { describe, expect, test } from "bun:test";
import { Archive } from "libarchive.js/dist/libarchive-node.mjs";

import { crc32, rar4, sevenZip } from "./fixtures";
import { ArchiveError, openArchive } from "./open";

const enc = new TextEncoder();
const entries = [
  { path: "Report/summary.txt", data: enc.encode("Quarterly numbers, all synthetic.") },
  { path: "Report/images/chart.bin", data: new Uint8Array(4096).map((_, i) => i % 251) },
  { path: "readme.md", data: enc.encode("# Hello, Zoë") },
];
const opened = (bytes: Uint8Array, name: string, limit?: number) => openArchive(Archive, new File([bytes as BlobPart], name), limit);
const asText = (files: { name: string; data: Uint8Array }[]) =>
  files.map((f) => ({ name: f.name, crc: crc32(f.data), size: f.data.length })).sort((a, b) => a.name.localeCompare(b.name));
const expected = asText(entries.map((e) => ({ name: e.path, data: e.data })));

describe("opens archives and gives back every file byte for byte", () => {
  test("RAR", async () => expect(asText(await opened(rar4(entries), "pack.rar"))).toEqual(expected));
  test("7z", async () => expect(asText(await opened(sevenZip(entries), "pack.7z"))).toEqual(expected));
  test("tar.gz", async () => {
    const tgz = await Archive.write({
      files: entries.map((e) => ({ file: new File([e.data as BlobPart], e.path.split("/").pop()!), pathname: e.path })),
      outputFileName: "pack.tar.gz",
      compression: "gzip" as never,
      format: "ustar" as never,
      passphrase: null,
    });
    expect(asText(await opened(new Uint8Array(await tgz.arrayBuffer()), "pack.tar.gz"))).toEqual(expected);
  });
});

test("paths that climb out of the folder are cleaned, so nothing lands outside it", async () => {
  const files = await opened(rar4([{ path: "../../etc/passwd", data: enc.encode("x") }]), "evil.rar");
  expect(files.map((f) => f.name)).toEqual(["etc/passwd"]);
});

test("a password-protected archive gets a clear reason, not garbage", async () => {
  const bytes = rar4([{ path: "secret.txt", data: enc.encode("x") }]);
  // Set the RAR 4 "encrypted" flag (0x04) on the file header, then fix its CRC.
  const at = 7 + 13;
  bytes[at + 3] |= 0x04;
  const size = bytes[at + 5] | (bytes[at + 6] << 8);
  const crc = crc32(bytes.subarray(at + 2, at + size)) & 0xffff;
  bytes[at] = crc & 0xff;
  bytes[at + 1] = crc >> 8;
  const error = await opened(bytes, "locked.rar").catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ArchiveError);
  expect((error as ArchiveError).reason).toBe("password");
});

test("something that is not an archive is refused with a reason", async () => {
  const error = await opened(enc.encode("just some text, not an archive at all"), "notes.rar").catch((e: unknown) => e);
  expect(["unreadable", "empty"]).toContain((error as ArchiveError).reason);
});

test("an archive that unpacks past the cap is stopped", async () => {
  const error = await opened(sevenZip(entries), "big.7z", 1000).catch((e: unknown) => e);
  expect((error as ArchiveError).reason).toBe("too-big");
});

test("a damaged archive with the right first bytes is refused, not crashed on", async () => {
  const bytes = rar4(entries).slice(0, 40);
  bytes.fill(0xee, 7);
  const error = await opened(bytes, "broken.rar").catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ArchiveError);
  expect(["unreadable", "empty"]).toContain((error as ArchiveError).reason);
});
