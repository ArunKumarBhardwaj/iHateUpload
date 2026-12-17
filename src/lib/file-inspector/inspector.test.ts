import { expect, test } from "bun:test";
import { fileHash, inspectFile } from "./inspector";

test("a disguised PDF reports its signature, version and extension warning", async () => {
  const report = await inspectFile(new File(["%PDF-1.7\n%%EOF"], "image.png", { type: "image/png" }));
  expect(report.format?.mime).toBe("application/pdf");
  expect(report.details["PDF version"]).toBe("1.7");
  expect(report.mismatch).toContain(".png");
  expect(report.hex).toContain("25 50 44 46 2d");
  expect(report.hex).toContain("%PDF-1.7.%%EOF");
});

test("reads JPEG frame after metadata and allows uppercase extensions", async () => {
  const header = Uint8Array.of(255, 216, 255, 225, 0, 4, 1, 2, 255, 194, 0, 17, 8, 1, 0, 2, 0);
  const report = await inspectFile(new File([header], "example.JPG"));
  expect(report.details.Dimensions).toBe("512 × 256 px");
  expect(report.mismatch).toBeUndefined();
});

test("recognizes a truncated image without guessing dimensions", async () => {
  const report = await inspectFile(new File(["GIF89a"], "short"));
  expect(report.format?.name).toBe("GIF");
  expect(report.details.Dimensions).toBeUndefined();
  expect(report.mismatch).toBeUndefined();
});

test("unknown binary data has no inferred MIME or mismatch, preview ends at byte 512", async () => {
  const file = new File([new Uint8Array(512), "hidden"], "photo.jpg", { type: "image/jpeg" });
  const report = await inspectFile(file);
  expect(report.format).toBeUndefined();
  expect(report.mismatch).toBeUndefined();
  expect(report.hex.split("\n")).toHaveLength(32);
  expect(report.hex).not.toContain("hidden");
});

test("counts UTF-8 lines without treating text extensions as wrong", async () => {
  const report = await inspectFile(new File(["café\r\n東京\n"], "table.csv"));
  expect(report.details.Lines).toBe("2");
  expect(report.mismatch).toBeUndefined();
});

test("empty files can be inspected and hashed", async () => {
  const file = new File([], "empty");
  expect((await inspectFile(file)).hex).toBe("");
  expect(await fileHash(file, new AbortController().signal, () => {}))
    .toBe("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
});

test("checksum covers the tail beyond the preview and can be cancelled", async () => {
  const data = new Uint8Array(2 ** 20 + 1);
  data[data.length - 1] = 42;
  const file = new File([data], "bytes");
  const controller = new AbortController();
  const expected = new Bun.CryptoHasher("sha256").update(data).digest("hex");
  expect(await fileHash(file, controller.signal, () => {})).toBe(expected);
  await expect(fileHash(file, controller.signal, () => controller.abort())).rejects.toThrow();
});

test("checks the PE signature before warning about a Windows executable", async () => {
  const text = await inspectFile(new File(["MZ is a two-letter prefix"], "notes.txt"));
  expect(text.format?.mime).toBe("text/plain");
  const header = new Uint8Array(128);
  header.set([77, 90]);
  header[60] = 64;
  header.set([80, 69], 64);
  const disguised = await inspectFile(new File([header], "notes.txt"));
  expect(disguised.mismatch).toContain("Windows executable");
});
