import { describe, expect, test } from "bun:test";
import JSZip from "jszip";
import { unzipSync } from "fflate";

import { createFileItems } from "../job";
import { checkFiles } from "./check";
import { lockFile, unlockFile } from "./crypt";
import { makeZip, openZip, safePath } from "./zip";

const enc = (s: string) => new TextEncoder().encode(s);
const dec = (b: Uint8Array) => new TextDecoder().decode(b);

describe("locked files", () => {
  test("come back with their name and every byte", async () => {
    const locked = await lockFile("résumé हिन्दी.txt", enc("top secret"), "correct horse");
    expect(dec(locked)).not.toContain("top secret");
    expect(dec(locked)).not.toContain("résumé");
    const open = await unlockFile(locked, "correct horse");
    expect([open.name, dec(open.data)]).toEqual(["résumé हिन्दी.txt", "top secret"]);
  });

  test("refuse a wrong password, a changed byte and other files", async () => {
    const locked = await lockFile("a.txt", enc("data"), "pw");
    expect(unlockFile(locked, "pW")).rejects.toThrow(/password/);
    for (const at of [10, 30, locked.length - 1]) {
      const bad = locked.slice();
      bad[at] ^= 1;
      expect(unlockFile(bad, "pw")).rejects.toThrow(/changed/);
    }
    expect(unlockFile(enc("just a text file that is long enough to have a header in it"), "pw")).rejects.toThrow(/not locked/);
  });

  test("the same file never locks to the same bytes twice", async () => {
    const [a, b] = [await lockFile("a", enc("x"), "pw"), await lockFile("a", enc("x"), "pw")];
    expect(a).not.toEqual(b);
  });
});

describe("ZIP", () => {
  test("keeps both files when names clash", async () => {
    const out = unzipSync(await makeZip([{ name: "a.txt", data: enc("1") }, { name: "A.txt", data: enc("2") }], 6));
    expect(Object.keys(out)).toEqual(["a.txt", "A (2).txt"]);
    expect(dec(out["A (2).txt"])).toBe("2");
  });

  test("opens folders, skips macOS litter", async () => {
    const zip = new JSZip();
    zip.file("docs/नोट.txt", "hello");
    zip.file("__MACOSX/docs/._x", "junk");
    zip.file("docs/.DS_Store", "junk");
    const files = await openZip(await zip.generateAsync({ type: "uint8array" }));
    expect(files.map((f) => [f.name, dec(f.data)])).toEqual([["docs/नोट.txt", "hello"]]);
  });

  test("paths cannot climb out of the folder", () => {
    expect(safePath("../../etc/passwd")).toBe("etc/passwd");
    expect(safePath("C:\\temp\\a.txt")).toBe("C_/temp/a.txt");
    expect(safePath("/..//")).toBe("");
  });

  test("stops at the size limit even when the ZIP lies about its size", async () => {
    const zip = await makeZip([{ name: "a.txt", data: new Uint8Array(500_000) }], 9);
    const v = new DataView(zip.buffer);
    for (let i = 0; i + 30 < zip.length; i++) {
      if (v.getUint32(i, true) === 0x04034b50) v.setUint32(i + 22, 10, true);
      if (v.getUint32(i, true) === 0x02014b50) v.setUint32(i + 24, 10, true);
    }
    await expect(openZip(zip, undefined, 1000)).rejects.toThrow(/more than 2 GB/);
  });

  test("says what is wrong with files it cannot open", async () => {
    expect(openZip(enc("nope"))).rejects.toThrow(/not a ZIP/);
    const locked = await makeZip([{ name: "a.txt", data: enc("secret text") }], 0);
    // Set the "encrypted" flag in the local and central headers.
    const v = new DataView(locked.buffer);
    for (let i = 0; i + 4 < locked.length; i++) {
      const sig = v.getUint32(i, true);
      if (sig === 0x04034b50) locked[i + 6] |= 1;
      if (sig === 0x02014b50) locked[i + 8] |= 1;
    }
    expect(openZip(locked)).rejects.toThrow(/password/);
  });
});

describe("file checks", () => {
  function inputs(...contents: BlobPart[]) {
    return createFileItems(contents.map((part, i) => new File([part], `sample-${i}.bin`)));
  }
  const noop = () => {};

  test("the displayed and saved checksums match the SHA-256 test vector", async () => {
    const [result] = await checkFiles("file-hash", inputs("abc"), noop);
    expect(result.previewText).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(await result.blob.text()).toBe(result.previewText);
  });

  test("reads large files in chunks and finds a changed byte past the first chunk", async () => {
    const bytes = new Uint8Array(2 ** 21 + 1);
    const files = inputs(bytes);
    files[0].file.arrayBuffer = () => { throw new Error("Whole file read"); };
    const [result] = await checkFiles("file-hash", files, noop);
    expect(result.previewText).toBe(new Bun.CryptoHasher("sha256").update(bytes).digest("hex"));
    bytes[bytes.length - 1] = 255;
    const [comparison] = await checkFiles("file-compare", [...files, ...inputs(bytes)], noop);
    expect(comparison.previewText).toContain("byte 2097153");
  });

  test("compares exactly two files regardless of name, including empty files", async () => {
    for (const content of ["", "same"]) {
      const [same] = await checkFiles("file-compare", inputs(content, content), noop);
      expect(same.previewText).toContain("identical");
    }
    const [different] = await checkFiles("file-compare", inputs("", "a"), noop);
    expect(different.previewText).toContain("Different file sizes");
    await expect(checkFiles("file-compare", inputs("a", "b", "c"), noop)).rejects.toThrow(/two/);
  });

  test("groups renamed copies, counts only extra bytes and skips unique sizes", async () => {
    const files = inputs("abc", "xyz", "abc", "", "", "unique", "abc");
    files[5].file.slice = () => { throw new Error("Read a unique size"); };
    const [report] = await checkFiles("duplicate-files", files, noop);
    expect(report.previewText).toContain("3 extra copies among 7 files · 6 B");
    expect(report.previewText).toContain("sample-0.bin\nsample-2.bin\nsample-6.bin");
    expect(report.previewText).toContain("sample-3.bin\nsample-4.bin");
    expect(report.previewText).not.toContain("sample-1.bin");
    const [distinct] = await checkFiles("duplicate-files", inputs("a", "b"), noop);
    expect(distinct.previewText).toContain("No duplicates");
  });
});
