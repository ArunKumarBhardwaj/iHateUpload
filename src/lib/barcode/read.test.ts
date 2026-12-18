import { beforeAll, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { prepareZXingModule as prepareReader } from "zxing-wasm/reader";
import { prepareZXingModule as prepareWriter, writeBarcode, type WriteInputBarcodeFormat } from "zxing-wasm/writer";

import { barcodeReport, codeOf, isbn10, readCodes } from "./read";

beforeAll(() => {
  const wasm = (dir: string) => readFileSync(`node_modules/zxing-wasm/dist/${dir}/zxing_${dir}.wasm`).buffer;
  prepareReader({ overrides: { wasmBinary: wasm("reader") } as never });
  prepareWriter({ overrides: { wasmBinary: wasm("writer") } as never });
});

async function png(text: string, format: WriteInputBarcodeFormat, scale = 3) {
  const out = await writeBarcode(text, { format, scale });
  if (!out.image) throw new Error(out.error);
  return out.image;
}

test("reads each common format back as printed", async () => {
  const cases: [string, WriteInputBarcodeFormat, string][] = [
    ["4006381333931", "EAN13", "EAN-13"],
    ["96385074", "EAN8", "EAN-8"],
    ["036000291452", "UPCA", "UPC-A"],
    ["INV-2026-0042", "Code128", "Code 128"],
    ["CODE39", "Code39", "Code 39"],
    ["upi://pay?pa=shop@okbank", "QRCode", "QR code"],
    ["LOT 42", "DataMatrix", "Data Matrix"],
  ];
  for (const [text, format, name] of cases) {
    expect(await readCodes(await png(text, format))).toEqual([{ format: name, text }]);
  }
});

test("finds a small, tilted code in a big noisy JPEG photo", async () => {
  const code = await loadImage(Buffer.from(await (await png("4006381333931", "EAN13", 2)).arrayBuffer()));
  const c = createCanvas(3000, 2000);
  const ctx = c.getContext("2d");
  for (let i = 0; i < 4000; i++) {
    ctx.fillStyle = `hsl(${i % 360},40%,${40 + (i % 40)}%)`;
    ctx.fillRect((i * 997) % 3000, (i * 613) % 2000, 30, 30);
  }
  ctx.translate(2100, 1300);
  ctx.rotate(0.14);
  ctx.fillStyle = "#fff";
  ctx.fillRect(-20, -20, code.width + 40, code.height + 40);
  ctx.drawImage(code, 0, 0);
  expect(await readCodes(new Blob([c.toBuffer("image/jpeg", 80)]))).toEqual([{ format: "EAN-13", text: "4006381333931" }]);
});

test("several codes in one picture are all read", async () => {
  const a = await loadImage(Buffer.from(await (await png("4006381333931", "EAN13")).arrayBuffer()));
  const b = await loadImage(Buffer.from(await (await png("SHIP-77", "Code128")).arrayBuffer()));
  const c = createCanvas(900, 300);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, 900, 300);
  ctx.drawImage(a, 20, 40);
  ctx.drawImage(b, 480, 40);
  const codes = await readCodes(new Blob([c.toBuffer("image/png")]));
  expect(codes.map((x) => x.text).sort()).toEqual(["4006381333931", "SHIP-77"]);
});

test("a picture with no code gives an empty list", async () => {
  const c = createCanvas(300, 200);
  c.getContext("2d").fillRect(0, 0, 300, 200);
  expect(await readCodes(new Blob([c.toBuffer("image/png")]))).toEqual([]);
});

test("UPC-A read as a 0-led EAN-13 is named UPC-A with its printed 12 digits", () => {
  expect(codeOf({ format: "EAN13", text: "0036000291452" })).toEqual({ format: "UPC-A", text: "036000291452" });
  expect(codeOf({ format: "EAN13", text: "4006381333931" })).toEqual({ format: "EAN-13", text: "4006381333931" });
});

test("books get their ISBN-10 too, from the published check digit rule", () => {
  expect(isbn10("9780306406157")).toBe("0306406152");
  expect(isbn10("9780804429573")).toBe("080442957X");
  expect(isbn10("9791032300824")).toBeNull();
  expect(isbn10("4006381333931")).toBeNull();
});

test("the report explains products, books and payment codes, and says when nothing was found", () => {
  const report = barcodeReport([
    { name: "shelf.jpg", codes: [{ format: "EAN-13", text: "9780306406157" }, { format: "QR code", text: "upi://pay?pa=shop@okbank&pn=Chai" }] },
    { name: "box.jpg", codes: [{ format: "UPC-A", text: "036000291452" }] },
    { name: "blur.jpg", codes: [] },
  ]);
  expect(report).toContain("1. EAN-13: 9780306406157\nA book: ISBN 9780306406157 (ISBN-10 0306406152).");
  expect(report).toContain("2. QR code: upi://pay?pa=shop@okbank&pn=Chai\nA UPI payment request to Chai (shop@okbank).");
  expect(report).toContain("box.jpg\n\nUPC-A: 036000291452\nA product number (GTIN).");
  expect(report).toContain("blur.jpg\nNo barcode found.");
});
