import { describe, expect, test } from "bun:test";
import SevenZip from "7z-wasm";
import { Archive } from "libarchive.js/dist/libarchive-node.mjs";

import { openZip, ZIP_LOCKED } from "@/lib/file-tools/zip";

import { crc32, rar4, rar5Locked, sevenZip } from "./fixtures";
import { ArchiveError, openArchive, type OpenLocked } from "./open";
import { extractWithSevenZip } from "./seven";

/** The same 7-Zip and the same steps as the browser worker, with the file copied in instead of mounted. */
const nodeSevenZip: OpenLocked = async (file, password, limit) => {
  const log: string[] = [];
  const z = await SevenZip({ print: (l: string) => log.push(l), printErr: (l: string) => log.push(l) });
  z.FS.mkdir("/in");
  z.FS.writeFile(`/in/${file.name}`, new Uint8Array(await file.arrayBuffer()));
  return extractWithSevenZip(z, log, `/in/${file.name}`, "/out", password, limit);
};

/** Builds a locked archive with 7-Zip itself; `-mhe=on` also hides the file names. */
async function lockedWith7z(name: string, files: { path: string; data: Uint8Array }[], password: string, flags: string[]) {
  const z = await SevenZip({ print: () => {}, printErr: () => {} });
  for (const f of files) {
    const dirs = f.path.split("/").slice(0, -1);
    dirs.forEach((_, i) => z.FS.analyzePath(`/src/${dirs.slice(0, i + 1).join("/")}`).exists || z.FS.mkdirTree(`/src/${dirs.slice(0, i + 1).join("/")}`));
    z.FS.mkdirTree("/src");
    z.FS.writeFile(`/src/${f.path}`, f.data);
  }
  z.FS.chdir("/src");
  expect(z.callMain(["a", `/${name}`, ".", `-p${password}`, "-y", ...flags])).toBe(0);
  return z.FS.readFile(`/${name}`);
}

const enc = new TextEncoder();
const entries = [
  { path: "Report/summary.txt", data: enc.encode("Quarterly numbers, all synthetic.") },
  { path: "Report/images/chart.bin", data: new Uint8Array(4096).map((_, i) => i % 251) },
  { path: "readme.md", data: enc.encode("# Hello, Zoë") },
];
const opened = (bytes: Uint8Array, name: string, limit?: number, password?: string) =>
  openArchive(Archive, new File([bytes as BlobPart], name), { limit, password, openLocked: nodeSevenZip });
const reason = (p: Promise<unknown>) => p.then(() => "opened", (e: unknown) => (e instanceof ArchiveError ? e.reason : String(e)));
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

describe("locked archives open with the right password and say which step failed", () => {
  const PASSWORD = "pässwörd 7";
  const locked: [string, string, () => Promise<Uint8Array>][] = [
    ["RAR 5", "locked.rar", () => rar5Locked(entries, PASSWORD)],
    ["RAR 5 with hidden names", "names.rar", () => rar5Locked(entries, PASSWORD, true)],
    ["7z with hidden names", "locked.7z", () => lockedWith7z("locked.7z", entries, PASSWORD, ["-mhe=on"])],
    ["7z", "plain-names.7z", () => lockedWith7z("plain-names.7z", entries, PASSWORD, [])],
  ];
  for (const [label, name, build] of locked) {
    test(label, async () => {
      const bytes = await build();
      expect(await reason(opened(bytes, name))).toBe("password");
      expect(await reason(opened(bytes, name, undefined, "wrong"))).toBe("wrong-password");
      expect(await reason(opened(bytes, name, 10, PASSWORD))).toBe("too-big");
      expect(asText(await opened(bytes, name, undefined, PASSWORD))).toEqual(expected);
    }, 30000);
  }

  test("a password typed for an archive that has none does no harm", async () => {
    expect(asText(await opened(rar4(entries), "pack.rar", undefined, "anything"))).toEqual(expected);
  });
});

describe("Extract ZIP hands locked ZIPs to 7-Zip", () => {
  for (const [label, method] of [["AES-256", "AES256"], ["ZipCrypto", "ZipCrypto"]] as const) {
    test(label, async () => {
      const zip = await lockedWith7z(`${method}.zip`, entries, "secret", [`-mem=${method}`]);
      await expect(openZip(zip)).rejects.toThrow(ZIP_LOCKED);
      const file = new File([zip as BlobPart], "locked.zip");
      expect(await reason(nodeSevenZip(file, "nope", 1e9))).toBe("wrong-password");
      const files = await nodeSevenZip(file, "secret", 1e9);
      const read = await Promise.all(files.map(async (f) => ({ name: f.path, data: await f.bytes() })));
      expect(asText(read)).toEqual(expected);
    }, 30000);
  }
});
