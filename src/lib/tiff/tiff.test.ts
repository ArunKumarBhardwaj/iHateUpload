import { expect, test } from "bun:test";

import { decodeFax, encodeG4 } from "./ccitt";
import { colourPattern, inkPattern } from "./fixtures";
import { dither, toInk } from "./ink";
import saved from "./libtiff.fixture.json";
import { openTiff, unLzw } from "./read";
import { tiffSize } from "./settings";
import { applyPredictor, lzwTiff, tiffWriter } from "./write";

const noJpeg = async () => {
  throw new Error("no JPEG expected");
};
const open = (name: keyof typeof saved) => openTiff(new Uint8Array(Buffer.from(saved[name], "base64")), noJpeg);

test.each(["g4", "g3", "g32d", "ccPackbits"] as const)("reads libtiff's black and white files: %s", async (name) => {
  const [page] = open(name);
  expect([page.width, page.height, page.dpi]).toEqual([45, 24, { x: 204, y: 196 }]);
  const { picture, note } = await page.load();
  expect(note).toBeUndefined();
  expect(picture).toEqual({ kind: "bits", data: inkPattern() });
});

test.each(["lzwTiles", "zipPlanes", "big"] as const)("reads libtiff's colour files: %s", async (name) => {
  const { picture } = await open(name)[0].load();
  expect(picture).toEqual({ kind: "rgb", data: colourPattern() });
});

test("group 4 comes back the same at awkward widths", () => {
  for (const width of [1, 7, 8, 9, 64, 1728, 2561, 5000]) {
    const stride = (width + 7) >> 3;
    for (const style of [0, 1, 2]) {
      const packed = new Uint8Array(stride * 12);
      for (let y = 0; y < 12; y++) {
        for (let x = 0; x < width; x++) {
          const on = style === 0 ? true : style === 1 ? (x * x + y * 31) % 7 < 3 : x > width - 3;
          if (on) packed[y * stride + (x >> 3)] |= 0x80 >> (x & 7);
        }
      }
      expect(decodeFax(encodeG4(packed, width, 12), width, 12, { scheme: 4 })).toEqual({ packed, rows: 12 });
    }
  }
});

test("a damaged fax keeps the rows before the damage", () => {
  const fax = encodeG4(inkPattern(), 45, 24);
  const cut = decodeFax(fax.subarray(0, fax.length >> 1), 45, 24, { scheme: 4 });
  expect(cut.rows).toBeGreaterThan(3);
  expect(cut.rows).toBeLessThan(24);
  expect(cut.packed.subarray(0, (cut.rows - 1) * 6)).toEqual(inkPattern().subarray(0, (cut.rows - 1) * 6));
});

test("LZW comes back the same past a full code table", () => {
  let seed = 5;
  const noise = new Uint8Array(60_000).map(() => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) >> 16);
  for (const data of [noise, new Uint8Array(50_000), new Uint8Array([9]), new Uint8Array(0)]) {
    expect(unLzw(lzwTiff(data), data.length)).toEqual(data);
  }
});

test("a file with several pages keeps their order, kind and size", async () => {
  const writer = tiffWriter("test");
  const gray = new Uint8Array(90 * 20).map((_, i) => i % 251);
  const stored = gray.slice();
  applyPredictor(stored, 90, 1);
  writer.addPage({ width: 45, height: 24, look: "bw", dpi: { x: 200, y: 200 }, rowsPerStrip: 24, strips: [{ data: encodeG4(inkPattern(), 45, 24), rows: 24 }] });
  writer.addPage({
    width: 90,
    height: 20,
    look: "gray",
    dpi: { x: 150, y: 150 },
    rowsPerStrip: 16,
    strips: [0, 16].map((y) => ({ data: lzwTiff(stored.subarray(y * 90, (y + 16) * 90)), rows: y ? 4 : 16 })),
  });
  const pages = openTiff(new Uint8Array(await writer.finish().arrayBuffer()), noJpeg);
  expect(pages.map((p) => [p.width, p.height, p.dpi?.x])).toEqual([[45, 24, 200], [90, 20, 150]]);
  expect((await pages[0].load()).picture).toEqual({ kind: "bits", data: inkPattern() });
  expect((await pages[1].load()).picture).toEqual({ kind: "gray", data: gray });
});

test("other files are refused in words", () => {
  expect(() => openTiff(new Uint8Array(40), noJpeg)).toThrow("is not a TIFF file");
  expect(() => openTiff(new Uint8Array(2), noJpeg)).toThrow("is not a TIFF file");
});

test("page sizes", () => {
  expect(tiffSize(612, 792, 300)).toEqual({ width: 2550, height: 3300, dpi: { x: 300, y: 300 } });
  const fax = tiffSize(612, 792, "fax");
  expect(fax.width).toBe(1728);
  // Letter in fine mode, give or take the fax width being a touch under 8.5 inches.
  expect(fax.height).toBeGreaterThan(2140);
  expect(fax.height).toBeLessThan(2160);
});

test("shading becomes dots with the same average, and text stays solid", () => {
  const flat = new Uint8Array(200 * 200).fill(191);
  const dark = dither(flat, 200, 200).reduce((a, b) => a + b, 0) / 40_000;
  expect(dark).toBeCloseTo(0.25, 1);
  const text = new Uint8Array(256 * 128).fill(250);
  for (let y = 40; y < 60; y++) text.fill(20, y * 256 + 30, y * 256 + 200);
  const packed = toInk(text, 256, 128);
  const count = packed.reduce((sum, b) => sum + b.toString(2).replaceAll("0", "").length, 0);
  expect(count).toBe(20 * 170);
});
