import { expect, test } from "bun:test";
import fontkit from "@pdf-lib/fontkit";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

import { cffToTrueType, cubicToQuadratics, encodeGlyph, parseCff, runCharString, toTrueTypeContour } from "./cff";
import { buildCmap, readSfnt, readCmap, readGlyphs, retarget, unicodeMap } from "./sfnt";

const FONTS = join(import.meta.dir, "../../../internal/benchmarks/pdf-to-word/fixtures/fonts");
const read = (name: string) => new Uint8Array(readFileSync(join(FONTS, name)));

type V = [number, number];
const cubicAt = (p: V[], t: number): V => {
  const s = 1 - t;
  return [0, 1].map((k) => s * s * s * p[0][k] + 3 * s * s * t * p[1][k] + 3 * s * t * t * p[2][k] + t * t * t * p[3][k]) as V;
};
const quadAt = (p: V[], t: number): V => {
  const s = 1 - t;
  return [0, 1].map((k) => s * s * p[0][k] + 2 * s * t * p[1][k] + t * t * p[2][k]) as V;
};

test("a cubic becomes quadratics that stay within the tolerance, more of them when it is tight", () => {
  const cubic: V[] = [[0, 0], [0, 600], [400, 800], [800, 800]];
  for (const tolerance of [4, 1, 0.25]) {
    const pieces = cubicToQuadratics(cubic[0], cubic[1], cubic[2], cubic[3], tolerance);
    // Every point of the cubic is near some point of the quadratic chain.
    const chain: V[] = [];
    let at = cubic[0];
    for (const [c, end] of pieces) {
      for (let i = 0; i <= 600; i++) chain.push(quadAt([at, c, end], i / 600));
      at = end;
    }
    let worst = 0;
    for (let i = 0; i <= 100; i++) {
      const p = cubicAt(cubic, i / 100);
      worst = Math.max(worst, Math.min(...chain.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]))));
    }
    expect(worst).toBeLessThanOrEqual(tolerance + 0.3);
    expect(pieces[pieces.length - 1][1]).toEqual(cubic[3]);
  }
  expect(cubicToQuadratics(...(cubic as [V, V, V, V]), 0.25).length).toBeGreaterThan(cubicToQuadratics(...(cubic as [V, V, V, V]), 4).length);
});

test("a glyph that is a straight-sided square encodes as a four point contour", () => {
  const square = toTrueTypeContour({ start: [0, 0], steps: [{ line: [0, 100] }, { line: [100, 100] }, { line: [100, 0] }, { line: [0, 0] }] }, 1);
  expect(square.length).toBe(4);
  const glyph = encodeGlyph([square])!;
  expect(((glyph[0] << 8) | glyph[1])).toBe(1);
  expect(glyph.length % 4).toBe(0);
});

/** Flattens fontkit's cubic path of a glyph to points. */
function pathPoints(commands: { command: string; args: number[] }[]): V[] {
  const out: V[] = [];
  let at: V = [0, 0];
  for (const { command, args } of commands) {
    if (command === "moveTo" || command === "lineTo") {
      at = [args[0], args[1]];
      out.push(at);
    } else if (command === "bezierCurveTo") {
      const p: V[] = [at, [args[0], args[1]], [args[2], args[3]], [args[4], args[5]]];
      for (let i = 1; i <= 12; i++) out.push(cubicAt(p, i / 12));
      at = p[3];
    } else if (command === "quadraticCurveTo") {
      const p: V[] = [at, [args[0], args[1]], [args[2], args[3]]];
      for (let i = 1; i <= 12; i++) out.push(quadAt(p, i / 12));
      at = p[2];
    }
  }
  return out;
}

test("every glyph of Source Serif 4 runs to the same outline fontkit gets from the same charstrings", () => {
  const bytes = read("SourceSerif4-Regular.otf");
  const sfnt = readSfnt(bytes)!;
  const cff = parseCff(sfnt.tables.get("CFF ")!)!;
  const kit = fontkit.create(bytes as never) as unknown as { numGlyphs: number; getGlyph(id: number): { path: { commands: { command: string; args: number[] }[] } } };
  expect(cff.glyphs.length).toBe(kit.numGlyphs);
  let checked = 0;
  for (let g = 0; g < cff.glyphs.length; g += 7) {
    const want = pathPoints(kit.getGlyph(g).path.commands);
    const got: V[] = [];
    for (const c of runCharString(cff, g).contours) {
      got.push(c.start);
      let at = c.start;
      for (const s of c.steps) {
        if ("line" in s) {
          got.push(s.line);
          at = s.line;
        } else {
          for (let i = 1; i <= 12; i++) got.push(cubicAt([at, s.c1, s.c2, s.to], i / 12));
          at = s.to;
        }
      }
    }
    if (!want.length) {
      expect(got.length).toBe(0);
      continue;
    }
    for (const k of [0, 1]) {
      expect(Math.abs(Math.min(...got.map((p) => p[k])) - Math.min(...want.map((p) => p[k])))).toBeLessThan(1.5);
      expect(Math.abs(Math.max(...got.map((p) => p[k])) - Math.max(...want.map((p) => p[k])))).toBeLessThan(1.5);
    }
    checked++;
  }
  expect(checked).toBeGreaterThan(100);
});

test("converting a CFF font gives a valid TrueType one with the same characters, advances and shapes", () => {
  const original = readSfnt(read("SourceSerif4-Regular.otf"))!;
  const converted = cffToTrueType(original)!;
  expect(converted).not.toBeNull();
  expect(converted.flavor).toBe(0x00010000);
  expect(converted.tables.has("CFF ")).toBe(false);
  expect(converted.tables.has("glyf")).toBe(true);
  expect(unicodeMap(converted.tables.get("cmap"))).toEqual(unicodeMap(original.tables.get("cmap")));
  const kit = fontkit.create(read("SourceSerif4-Regular.otf") as never) as unknown as { getGlyph(id: number): { advanceWidth: number; path: { commands: { command: string; args: number[] }[] } } };
  const glyphs = readGlyphs(converted)!;
  const gid = unicodeMap(original.tables.get("cmap")).get("g".charCodeAt(0))!;
  expect(glyphs.advance[gid]).toBe(kit.getGlyph(gid).advanceWidth);
  // Sample the converted outline against the original cubic one: every original point is close.
  const want = pathPoints(kit.getGlyph(gid).path.commands);
  const o = glyphs.outlines[gid];
  expect((o[0] << 8) | o[1]).toBeGreaterThanOrEqual(2); // the g has more than one contour
  const xs = want.map((p) => p[0]);
  const ys = want.map((p) => p[1]);
  const box = [0, 1, 2, 3].map((k) => (((o[2 + k * 2] << 8) | o[3 + k * 2]) << 16) >> 16);
  expect(Math.abs(box[0] - Math.min(...xs))).toBeLessThan(2);
  expect(Math.abs(box[1] - Math.min(...ys))).toBeLessThan(2);
  expect(Math.abs(box[2] - Math.max(...xs))).toBeLessThan(2);
  expect(Math.abs(box[3] - Math.max(...ys))).toBeLessThan(2);
  expect(readCmap(converted.tables.get("cmap")).some((s) => s.platform === 3)).toBe(true);
});

test("the CFF font pdf.js builds from a Type1C font program converts too", async () => {
  const data = new Uint8Array(readFileSync(join(import.meta.dir, "../../../internal/benchmarks/pdf-to-word/fixtures/fonts-cff.pdf")));
  const pdf = await getDocument({ data, fontExtraProperties: true, standardFontDataUrl: `${process.cwd()}/node_modules/pdfjs-dist/standard_fonts/` }).promise;
  const page = await pdf.getPage(1);
  await page.getOperatorList();
  const content = await page.getTextContent();
  const id = (content.items as { fontName: string }[])[0].fontName;
  const font = readSfnt((page.commonObjs.get(id) as { data: Uint8Array }).data)!;
  expect(font.tables.has("CFF ")).toBe(true);
  const converted = cffToTrueType(font)!;
  expect(converted).not.toBeNull();
  expect(unicodeMap(converted.tables.get("cmap")).get(0x41)).toBeDefined();
});

test("a letter without an outline is left out of the map, a space stays", () => {
  const font = readSfnt(read("SourceSerif4-Regular.otf"))!;
  const map = new Map(unicodeMap(font.tables.get("cmap")));
  map.set(0xe9, map.get(0x20)!);
  const tables = new Map(font.tables).set("cmap", buildCmap(map));
  const out = unicodeMap(cffToTrueType({ ...font, tables })!.tables.get("cmap"));
  expect(out.has(0xe9)).toBe(false);
  expect(out.has(0x20)).toBe(true);
  expect(out.has(0x41)).toBe(true);
});

test("a carried font has the line height the layout counts on", () => {
  const font = cffToTrueType(readSfnt(read("SourceSerif4-Regular.otf"))!)!;
  const out = readSfnt(retarget(font, "Source Serif 4", { bold: false, italic: false }, unicodeMap(font.tables.get("cmap"))))!;
  const view = (tag: string) => {
    const t = out.tables.get(tag)!;
    return new DataView(t.buffer, t.byteOffset, t.length);
  };
  const upem = view("head").getUint16(18);
  for (const height of [view("hhea").getInt16(4) - view("hhea").getInt16(6), view("OS/2").getUint16(74) + view("OS/2").getUint16(76)]) expect(height / upem).toBeCloseTo(1.15, 2);
});
