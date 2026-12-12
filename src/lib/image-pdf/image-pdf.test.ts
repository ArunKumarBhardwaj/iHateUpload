import { expect, test } from "bun:test";
import { PDFDocument, PDFRawStream } from "@cantoo/pdf-lib";
import { unzlibSync } from "fflate";

import { decodeFax } from "@/lib/tiff/ccitt";
import { colourPattern, inkPattern } from "@/lib/tiff/fixtures";
import { embedPicture, simplify } from "./embed";
import { num, placePicture, uprightMatrix } from "./layout";
import { ellipsePath, parsePath, rectPath } from "./svg-path";

const box = { x: 10, y: 20, width: 100, height: 50 };

test("a page the size of its picture, with or without a margin", () => {
  expect(placePicture(300, 200, { page: "fit", margin: "none" })).toEqual({
    page: [300, 200],
    box: { x: 0, y: 0, width: 300, height: 200 },
  });
  const small = placePicture(300, 200, { page: "fit", margin: "small" });
  expect(small.page[0]).toBeCloseTo(300 + 2 * 28.35, 1);
  expect(Math.max(...placePicture(90_000, 100, { page: "fit", margin: "none" }).page)).toBe(14400);
});

test("A4 turns with the picture and centres it", () => {
  const wide = placePicture(400, 100, { page: "a4", margin: "none" });
  expect(wide.page).toEqual([841.89, 595.28]);
  expect(wide.box.width).toBeCloseTo(841.89);
  expect(wide.box.y * 2 + wide.box.height).toBeCloseTo(595.28);
  expect(placePicture(100, 400, { page: "letter", margin: "big" }).page).toEqual([612, 792]);
});

test("every orientation lands its top left corner where a viewer would", () => {
  // The stored picture's first pixel sits at (0, 1) in PDF image space.
  const firstPixel = (o: number) => {
    const [, , c, d, e, f] = uprightMatrix(o, box);
    return [c + e, d + f];
  };
  const [left, right, bottom, top] = [10, 110, 20, 70];
  expect([1, 2, 3, 4, 5, 6, 7, 8].map(firstPixel)).toEqual([
    [left, top], [right, top], [right, bottom], [left, bottom],
    [left, top], [right, top], [right, bottom], [left, bottom],
  ]);
});

test("numbers never use an exponent", () => {
  expect([num(1e-9), num(0.00001234), num(123456.789123), num(-0)]).toEqual(["0", "0.00001234", "123456.79", "0"]);
});

test("grey and black and white are found inside colour pixels", () => {
  expect(simplify({ kind: "rgb", data: new Uint8Array([0, 0, 0, 255, 255, 255, 0, 0, 0]) }, 3)).toEqual({
    kind: "bits",
    data: new Uint8Array([0b10100000]),
  });
  expect(simplify({ kind: "rgb", data: new Uint8Array([9, 9, 9, 40, 40, 40]) }, 2)).toEqual({
    kind: "gray",
    data: new Uint8Array([9, 40]),
  });
  expect(simplify({ kind: "rgb", data: new Uint8Array([9, 9, 8]) }, 1).kind).toBe("rgb");
});

test("embedded pixels come back exactly", async () => {
  const pdf = await PDFDocument.create();
  const stream = async (...args: [Parameters<typeof embedPicture>[1], number, number]) =>
    pdf.context.lookup(await embedPicture(pdf, ...args)) as PDFRawStream;

  const fax = await stream({ kind: "bits", data: inkPattern() }, 45, 24);
  if (fax.dict.toString().includes("CCITTFaxDecode")) {
    expect(decodeFax(fax.contents, 45, 24, { scheme: 4 }).packed).toEqual(inkPattern());
  } else {
    expect(unzlibSync(fax.contents)).toEqual(inkPattern());
  }

  const flat = new Uint8Array(40 * 10 * 3).map((_, i) => (Math.floor(i / 3) % 2 ? [200, 10, 10] : [0, 0, 250])[i % 3]);
  const few = await stream({ kind: "rgb", data: flat }, 40, 10);
  expect(few.dict.toString()).toContain("/Indexed /DeviceRGB 1");
  expect(unzlibSync(few.contents).slice(0, 4)).toEqual(new Uint8Array([0, 1, 0, 1]));

  const many = await stream({ kind: "rgb", data: colourPattern() }, 30, 20);
  const rows = unzlibSync(many.contents);
  const back = new Uint8Array(30 * 20 * 3);
  for (let y = 0; y < 20; y++) {
    const filter = rows[y * 91];
    for (let i = 0; i < 90; i++) {
      const at = y * 90 + i;
      const a = i >= 3 ? back[at - 3] : 0;
      const b = y ? back[at - 90] : 0;
      const c = i >= 3 && y ? back[at - 93] : 0;
      const p = [a, b, c].reduce((best, v) => (Math.abs(a + b - c - v) < Math.abs(a + b - c - best) ? v : best));
      back[at] = rows[y * 91 + 1 + i] + [0, a, b, 0, p][filter];
    }
  }
  expect(back).toEqual(colourPattern());
});

test("path data in its many spellings", () => {
  expect(parsePath("M1 2l3-4.5.5.5zm1,1")).toEqual([["M", 1, 2], ["L", 4, -2.5], ["L", 4.5, -2], ["Z"], ["M", 2, 3]]);
  expect(parsePath("m1 1 2 2H9v-1")).toEqual([["M", 1, 1], ["L", 3, 3], ["L", 9, 3], ["L", 9, 2]]);
  // A smooth curve mirrors the last control point; a quadratic becomes the same cubic.
  expect(parsePath("M0 0C0 5 5 10 10 10S20 5 20 0")[2]).toEqual(["C", 15, 10, 20, 5, 20, 0]);
  expect(parsePath("M0 0Q3 6 6 0")[1]).toEqual(["C", 2, 4, 4, 4, 6, 0]);
  expect(parsePath("M0 0L5 5 oops L9 9")).toHaveLength(2);
  expect(parsePath("L5 5")).toEqual([]);
});

test("arcs stay on their circle", () => {
  for (const path of [ellipsePath(50, 50, 40, 40), "M10 50a40 40 0 1180 0", "M90 50A40 40 0 1 0 10 50"]) {
    for (const s of parsePath(path)) {
      if (s[0] === "Z") continue;
      expect(Math.hypot((s.at(-2) as number) - 50, (s.at(-1) as number) - 50)).toBeCloseTo(40, 5);
    }
  }
  expect(parsePath("M0 0A0 5 0 0 1 9 9")[1]).toEqual(["L", 9, 9]);
  expect(parsePath(rectPath(0, 0, 10, 10, 50, 50)).filter((s) => s[0] === "C")).toHaveLength(4);
});
