/**
 * CFF outlines to TrueType outlines. Word embeds TrueType-flavoured fonts, but PDFs made by LaTeX,
 * InDesign and many others carry PostScript (CFF) ones, so those are converted: the Type 2 charstrings
 * are run to get cubic contours, each cubic is replaced by quadratics within a set error (the job
 * fontTools' cu2qu does), and the result is written as glyf/loca.
 */
import { buildCmap, readSfnt, TRUETYPE, unicodeMap, writeSfnt, type Sfnt, type Tables } from "./sfnt";

const u16 = (d: Uint8Array, at: number) => (d[at] << 8) | d[at + 1];

type Index = Uint8Array[];

function readIndex(d: Uint8Array, at: number): { items: Index; end: number } {
  const count = u16(d, at);
  if (count === 0) return { items: [], end: at + 2 };
  const offSize = d[at + 2];
  const offsets: number[] = [];
  for (let i = 0; i <= count; i++) {
    let v = 0;
    for (let k = 0; k < offSize; k++) v = v * 256 + d[at + 3 + i * offSize + k];
    offsets.push(v);
  }
  const base = at + 3 + (count + 1) * offSize - 1;
  const items: Index = [];
  for (let i = 0; i < count; i++) items.push(d.subarray(base + offsets[i], base + offsets[i + 1]));
  return { items, end: base + offsets[count] };
}

type Dict = Map<number, number[]>;

/** A DICT as operator to operands; two-byte operators (12 x) are stored as 1200 + x. */
function readDict(d: Uint8Array): Dict {
  const out: Dict = new Map();
  let stack: number[] = [];
  for (let i = 0; i < d.length; ) {
    const b = d[i++];
    if (b <= 21) {
      let op = b;
      if (b === 12) op = 1200 + d[i++];
      out.set(op, stack);
      stack = [];
    } else if (b === 28) {
      stack.push(((d[i] << 24) | (d[i + 1] << 16)) >> 16);
      i += 2;
    } else if (b === 29) {
      stack.push((d[i] << 24) | (d[i + 1] << 16) | (d[i + 2] << 8) | d[i + 3]);
      i += 4;
    } else if (b === 30) {
      let text = "";
      for (let done = false; !done && i < d.length; ) {
        const byte = d[i++];
        for (const nib of [byte >> 4, byte & 15]) {
          if (nib === 15) {
            done = true;
            break;
          }
          text += nib < 10 ? String(nib) : nib === 10 ? "." : nib === 11 ? "E" : nib === 12 ? "E-" : nib === 14 ? "-" : "";
        }
      }
      stack.push(parseFloat(text) || 0);
    } else if (b >= 32 && b <= 246) stack.push(b - 139);
    else if (b >= 247 && b <= 250) stack.push((b - 247) * 256 + d[i++] + 108);
    else if (b >= 251 && b <= 254) stack.push(-(b - 251) * 256 - d[i++] - 108);
  }
  return out;
}

type Private = { subrs: Index; defaultWidth: number; nominalWidth: number };

function readPrivate(cff: Uint8Array, dict: Dict): Private {
  const spec = dict.get(18);
  if (!spec || spec.length < 2) return { subrs: [], defaultWidth: 0, nominalWidth: 0 };
  const [size, offset] = spec;
  const priv = readDict(cff.subarray(offset, offset + size));
  const subrOffset = priv.get(19)?.[0];
  return {
    subrs: subrOffset ? readIndex(cff, offset + subrOffset).items : [],
    defaultWidth: priv.get(20)?.[0] ?? 0,
    nominalWidth: priv.get(21)?.[0] ?? 0,
  };
}

export type Font = {
  glyphs: Uint8Array[];
  gsubrs: Index;
  /** The private data (local subrs, widths) that applies to a glyph. */
  privateOf: (gid: number) => Private;
};

export function parseCff(cff: Uint8Array): Font | null {
  if (cff.length < 4 || cff[0] !== 1) return null;
  const header = cff[2];
  const names = readIndex(cff, header);
  const tops = readIndex(cff, names.end);
  const strings = readIndex(cff, tops.end);
  const gsubrs = readIndex(cff, strings.end).items;
  if (!tops.items.length) return null;
  const top = readDict(tops.items[0]);
  const csOffset = top.get(17)?.[0];
  if (!csOffset) return null;
  const glyphs = readIndex(cff, csOffset).items;
  if (top.has(1230)) {
    // CID-keyed: one private dict per font dict, picked per glyph by FDSelect.
    const fdOffset = top.get(1236)?.[0];
    const selOffset = top.get(1237)?.[0];
    if (!fdOffset || !selOffset) return null;
    const privates = readIndex(cff, fdOffset).items.map((fd) => readPrivate(cff, readDict(fd)));
    const select = new Uint8Array(glyphs.length);
    const format = cff[selOffset];
    if (format === 0) for (let g = 0; g < glyphs.length; g++) select[g] = cff[selOffset + 1 + g];
    else if (format === 3) {
      const ranges = u16(cff, selOffset + 1);
      for (let r = 0; r < ranges; r++) {
        const first = u16(cff, selOffset + 3 + r * 3);
        const fd = cff[selOffset + 5 + r * 3];
        const next = u16(cff, selOffset + 6 + r * 3);
        for (let g = first; g < next && g < glyphs.length; g++) select[g] = fd;
      }
    } else return null;
    return { glyphs, gsubrs, privateOf: (g) => privates[select[g]] ?? privates[0] };
  }
  const priv = readPrivate(cff, top);
  return { glyphs, gsubrs, privateOf: () => priv };
}

export type Pt = { x: number; y: number; on: boolean };
/** Closed cubic contours: a start point and, per step, a line or a cubic with two control points. */
export type CubicContour = { start: [number, number]; steps: ({ line: [number, number] } | { c1: [number, number]; c2: [number, number]; to: [number, number] })[] };

const bias = (n: number) => (n < 1240 ? 107 : n < 33900 ? 1131 : 32768);

/** Runs one Type 2 charstring; returns its contours and advance width (or null for the default). */
export function runCharString(font: Font, gid: number): { contours: CubicContour[]; width: number | null } {
  const priv = font.privateOf(gid);
  const contours: CubicContour[] = [];
  let current: CubicContour | null = null;
  let x = 0;
  let y = 0;
  let stack: number[] = [];
  let stems = 0;
  let width: number | null = null;
  let haveWidth = false;
  let done = false;

  const checkWidth = (expected: number | ((n: number) => boolean)) => {
    if (haveWidth) return;
    haveWidth = true;
    const extra = typeof expected === "number" ? stack.length > expected : expected(stack.length);
    if (extra) width = priv.nominalWidth + (stack.shift() ?? 0);
  };
  const close = () => {
    if (current && current.steps.length) contours.push(current);
    current = null;
  };
  const moveTo = (dx: number, dy: number) => {
    close();
    x += dx;
    y += dy;
    current = { start: [x, y], steps: [] };
  };
  const lineTo = (dx: number, dy: number) => {
    if (!current) current = { start: [x, y], steps: [] };
    x += dx;
    y += dy;
    current.steps.push({ line: [x, y] });
  };
  const curveTo = (dx1: number, dy1: number, dx2: number, dy2: number, dx3: number, dy3: number) => {
    if (!current) current = { start: [x, y], steps: [] };
    const c1: [number, number] = [x + dx1, y + dy1];
    const c2: [number, number] = [c1[0] + dx2, c1[1] + dy2];
    x = c2[0] + dx3;
    y = c2[1] + dy3;
    current.steps.push({ c1, c2, to: [x, y] });
  };

  const run = (code: Uint8Array, depth: number) => {
    if (depth > 10) return;
    for (let i = 0; i < code.length && !done; ) {
      const b = code[i++];
      if (b >= 32 || b === 28) {
        if (b === 28) {
          stack.push(((code[i] << 24) | (code[i + 1] << 16)) >> 16);
          i += 2;
        } else if (b <= 246) stack.push(b - 139);
        else if (b <= 250) stack.push((b - 247) * 256 + code[i++] + 108);
        else if (b <= 254) stack.push(-(b - 251) * 256 - code[i++] - 108);
        else {
          stack.push(((code[i] << 24) | (code[i + 1] << 16) | (code[i + 2] << 8) | code[i + 3]) / 65536);
          i += 4;
        }
        continue;
      }
      const s = stack;
      switch (b) {
        case 1:
        case 3:
        case 18:
        case 23:
          checkWidth((n) => n % 2 === 1);
          stems += stack.length >> 1;
          stack = [];
          break;
        case 19:
        case 20:
          checkWidth((n) => n % 2 === 1);
          stems += stack.length >> 1;
          stack = [];
          i += Math.ceil(stems / 8);
          break;
        case 21:
          checkWidth(2);
          moveTo(stack[0] ?? 0, stack[1] ?? 0);
          stack = [];
          break;
        case 22:
          checkWidth(1);
          moveTo(stack[0] ?? 0, 0);
          stack = [];
          break;
        case 4:
          checkWidth(1);
          moveTo(0, stack[0] ?? 0);
          stack = [];
          break;
        case 5:
          for (let k = 0; k + 1 < s.length; k += 2) lineTo(s[k], s[k + 1]);
          stack = [];
          break;
        case 6:
        case 7: {
          let horizontal = b === 6;
          for (const v of s) {
            if (horizontal) lineTo(v, 0);
            else lineTo(0, v);
            horizontal = !horizontal;
          }
          stack = [];
          break;
        }
        case 8:
          for (let k = 0; k + 5 < s.length; k += 6) curveTo(s[k], s[k + 1], s[k + 2], s[k + 3], s[k + 4], s[k + 5]);
          stack = [];
          break;
        case 24: {
          let k = 0;
          for (; k + 5 < s.length - 2; k += 6) curveTo(s[k], s[k + 1], s[k + 2], s[k + 3], s[k + 4], s[k + 5]);
          lineTo(s[k], s[k + 1]);
          stack = [];
          break;
        }
        case 25: {
          let k = 0;
          for (; k + 1 < s.length - 6; k += 2) lineTo(s[k], s[k + 1]);
          curveTo(s[k], s[k + 1], s[k + 2], s[k + 3], s[k + 4], s[k + 5]);
          stack = [];
          break;
        }
        case 26: {
          let k = 0;
          let dx1 = 0;
          if (s.length % 4 === 1) dx1 = s[k++];
          for (; k + 3 < s.length; k += 4) {
            curveTo(dx1, s[k], s[k + 1], s[k + 2], 0, s[k + 3]);
            dx1 = 0;
          }
          stack = [];
          break;
        }
        case 27: {
          let k = 0;
          let dy1 = 0;
          if (s.length % 4 === 1) dy1 = s[k++];
          for (; k + 3 < s.length; k += 4) {
            curveTo(s[k], dy1, s[k + 1], s[k + 2], s[k + 3], 0);
            dy1 = 0;
          }
          stack = [];
          break;
        }
        case 30:
        case 31: {
          let horizontal = b === 31;
          for (let k = 0; k + 3 < s.length; k += 4) {
            const last = s.length - k === 5 ? s[k + 4] : 0;
            if (horizontal) curveTo(s[k], 0, s[k + 1], s[k + 2], last, s[k + 3]);
            else curveTo(0, s[k], s[k + 1], s[k + 2], s[k + 3], last);
            horizontal = !horizontal;
          }
          stack = [];
          break;
        }
        case 10:
        case 29: {
          const list = b === 10 ? priv.subrs : font.gsubrs;
          const n = (stack.pop() ?? 0) + bias(list.length);
          if (list[n]) run(list[n], depth + 1);
          break;
        }
        case 11:
          return;
        case 14:
          checkWidth((n) => n === 1 || n === 5);
          close();
          done = true;
          break;
        case 12: {
          const op = code[i++];
          if (op === 34) {
            // hflex
            curveTo(s[0], 0, s[1], s[2], s[3], 0);
            curveTo(s[4], 0, s[5], -s[2], s[6], 0);
          } else if (op === 35) {
            curveTo(s[0], s[1], s[2], s[3], s[4], s[5]);
            curveTo(s[6], s[7], s[8], s[9], s[10], s[11]);
          } else if (op === 36) {
            curveTo(s[0], s[1], s[2], s[3], s[4], 0);
            curveTo(s[5], 0, s[6], s[7], s[8], -(s[1] + s[3] + s[7]));
          } else if (op === 37) {
            const dx = s[0] + s[2] + s[4] + s[6] + s[8];
            const dy = s[1] + s[3] + s[5] + s[7] + s[9];
            curveTo(s[0], s[1], s[2], s[3], s[4], s[5]);
            if (Math.abs(dx) > Math.abs(dy)) curveTo(s[6], s[7], s[8], s[9], s[10], -dy);
            else curveTo(s[6], s[7], s[8], s[9], -dx, s[10]);
          }
          stack = [];
          break;
        }
        default:
          stack = [];
      }
    }
  };
  run(font.glyphs[gid], 0);
  close();
  return { contours, width: haveWidth && width !== null ? width : null };
}

type V = [number, number];
const mid = (a: V, b: V): V => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

/** Splits a cubic at t = 1/2 (de Casteljau). */
function halve(p0: V, p1: V, p2: V, p3: V): [[V, V, V, V], [V, V, V, V]] {
  const a = mid(p0, p1);
  const b = mid(p1, p2);
  const c = mid(p2, p3);
  const d = mid(a, b);
  const e = mid(b, c);
  const f = mid(d, e);
  return [
    [p0, a, d, f],
    [f, e, c, p3],
  ];
}

/**
 * Quadratic control points that follow the cubic within `tolerance` (font units), as a list of
 * [control, end] pairs. The same contract as fontTools' cu2qu: bounded error, as few pieces as it takes.
 */
export function cubicToQuadratics(p0: V, p1: V, p2: V, p3: V, tolerance: number, depth = 0): [V, V][] {
  // The quadratic that agrees with the cubic's end tangents and meets it halfway.
  const q: V = [(3 * (p1[0] + p2[0]) - (p0[0] + p3[0])) / 4, (3 * (p1[1] + p2[1]) - (p0[1] + p3[1])) / 4];
  let worst = 0;
  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const s = 1 - t;
    const cx = s * s * s * p0[0] + 3 * s * s * t * p1[0] + 3 * s * t * t * p2[0] + t * t * t * p3[0];
    const cy = s * s * s * p0[1] + 3 * s * s * t * p1[1] + 3 * s * t * t * p2[1] + t * t * t * p3[1];
    const qx = s * s * p0[0] + 2 * s * t * q[0] + t * t * p3[0];
    const qy = s * s * p0[1] + 2 * s * t * q[1] + t * t * p3[1];
    worst = Math.max(worst, Math.hypot(cx - qx, cy - qy));
  }
  if (worst <= tolerance || depth >= 6) return [[q, p3]];
  const [l, r] = halve(p0, p1, p2, p3);
  return [...cubicToQuadratics(...l, tolerance, depth + 1), ...cubicToQuadratics(...r, tolerance, depth + 1)];
}

/** One contour as TrueType points, with the direction TrueType expects (outer shapes clockwise). */
export function toTrueTypeContour(contour: CubicContour, tolerance: number): Pt[] {
  const pts: Pt[] = [{ x: contour.start[0], y: contour.start[1], on: true }];
  let at: V = contour.start;
  for (const step of contour.steps) {
    if ("line" in step) {
      pts.push({ x: step.line[0], y: step.line[1], on: true });
      at = step.line;
    } else {
      for (const [c, end] of cubicToQuadratics(at, step.c1, step.c2, step.to, tolerance)) {
        pts.push({ x: c[0], y: c[1], on: false }, { x: end[0], y: end[1], on: true });
      }
      at = step.to;
    }
  }
  // A contour that closes on its start would repeat that point.
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (pts.length > 1 && last.on && Math.abs(last.x - first.x) < 0.01 && Math.abs(last.y - first.y) < 0.01) pts.pop();
  return pts.reverse();
}

const round = (v: number) => Math.round(v);

/** One simple glyph in glyf format; null for a glyph with no outline. */
export function encodeGlyph(contours: Pt[][]): Uint8Array | null {
  const all = contours.filter((c) => c.length >= 2).flat();
  if (!all.length) return null;
  const xs = all.map((p) => round(p.x));
  const ys = all.map((p) => round(p.y));
  const flags: number[] = [];
  const xb: number[] = [];
  const yb: number[] = [];
  let px = 0;
  let py = 0;
  const ends: number[] = [];
  let n = 0;
  for (const c of contours.filter((c) => c.length >= 2)) {
    for (const p of c) {
      const x = round(p.x);
      const y = round(p.y);
      let f = p.on ? 1 : 0;
      const dx = x - px;
      const dy = y - py;
      if (dx === 0) f |= 16;
      else if (Math.abs(dx) < 256) {
        f |= 2 | (dx > 0 ? 16 : 0);
        xb.push(Math.abs(dx));
      } else xb.push(dx & 0xffff);
      if (dy === 0) f |= 32;
      else if (Math.abs(dy) < 256) {
        f |= 4 | (dy > 0 ? 32 : 0);
        yb.push(Math.abs(dy));
      } else yb.push(dy & 0xffff);
      // Remember how wide each coordinate was written, to lay the bytes out below.
      flags.push(f);
      px = x;
      py = y;
      n++;
    }
    ends.push(n - 1);
  }
  const bytes: number[] = [];
  const push16 = (v: number) => bytes.push((v >> 8) & 255, v & 255);
  push16(ends.length);
  push16(Math.min(...xs));
  push16(Math.min(...ys));
  push16(Math.max(...xs));
  push16(Math.max(...ys));
  for (const e of ends) push16(e);
  push16(0);
  bytes.push(...flags);
  // Coordinates: short ones are one byte, long ones two; flags say which.
  let xi = 0;
  let yi = 0;
  for (const f of flags) {
    if (f & 2) bytes.push(xb[xi++]);
    else if (!(f & 16)) {
      push16(xb[xi++]);
    }
  }
  for (const f of flags) {
    if (f & 4) bytes.push(yb[yi++]);
    else if (!(f & 32)) {
      push16(yb[yi++]);
    }
  }
  while (bytes.length % 4) bytes.push(0);
  return Uint8Array.from(bytes);
}

/**
 * A TrueType-flavoured copy of an OpenType font with CFF outlines. Character mapping, metrics and
 * name come from the original; the outlines are rebuilt as quadratics within 1/1000 em.
 */
export function cffToTrueType(font: Sfnt): Sfnt | null {
  const cffTable = font.tables.get("CFF ");
  const head = font.tables.get("head");
  const hhea = font.tables.get("hhea");
  const hmtx = font.tables.get("hmtx");
  if (!cffTable || !head || head.length < 54 || !hhea || !hmtx) return null;
  const cff = parseCff(cffTable);
  if (!cff) return null;
  const count = cff.glyphs.length;
  const upem = u16(head, 18) || 1000;
  const tolerance = Math.max(0.5, upem / 1000);

  const outlines: (Uint8Array | null)[] = [];
  const bboxMin: number[] = [];
  let maxPoints = 0;
  let maxContours = 0;
  for (let g = 0; g < count; g++) {
    let contours: Pt[][] = [];
    try {
      contours = runCharString(cff, g).contours.map((c) => toTrueTypeContour(c, tolerance));
    } catch {
      contours = [];
    }
    const glyph = encodeGlyph(contours);
    outlines.push(glyph);
    bboxMin.push(glyph ? (((glyph[2] << 8) | glyph[3]) << 16) >> 16 : 0);
    maxPoints = Math.max(maxPoints, contours.reduce((a, c) => a + c.length, 0));
    maxContours = Math.max(maxContours, contours.length);
  }

  const offsets = [0];
  for (const o of outlines) offsets.push(offsets[offsets.length - 1] + (o?.length ?? 0));
  const glyf = new Uint8Array(offsets[count]);
  outlines.forEach((o, g) => o && glyf.set(o, offsets[g]));
  const loca = new Uint8Array((count + 1) * 4);
  const lv = new DataView(loca.buffer);
  offsets.forEach((o, g) => lv.setUint32(g * 4, o));

  // Advances stay as they were; the left bearing of a TrueType glyph is where its outline starts.
  const metrics = Math.max(1, u16(hhea, 34));
  const newHmtx = new Uint8Array(count * 4);
  const hv = new DataView(newHmtx.buffer);
  for (let g = 0; g < count; g++) {
    const m = Math.min(g, metrics - 1);
    hv.setUint16(g * 4, u16(hmtx, m * 4));
    hv.setInt16(g * 4 + 2, bboxMin[g]);
  }
  const tables: Tables = new Map(font.tables);
  // An accented letter built from two others arrives without an outline. Left out of the map, Word
  // takes that one letter from another font instead of showing nothing.
  const map = unicodeMap(font.tables.get("cmap"));
  const drawn = new Map([...map].filter(([c, g]) => outlines[g] || /^[\p{Z}\p{C}]$/u.test(String.fromCodePoint(c))));
  if (![...drawn.values()].some((g) => outlines[g])) return null;
  if (drawn.size < map.size) tables.set("cmap", buildCmap(drawn));
  tables.delete("CFF ");
  tables.delete("VORG");
  tables.set("glyf", glyf);
  tables.set("loca", loca);
  tables.set("hmtx", newHmtx);
  const newHead = head.slice();
  new DataView(newHead.buffer).setInt16(50, 1);
  tables.set("head", newHead);
  const newHhea = hhea.slice();
  new DataView(newHhea.buffer).setUint16(34, count);
  tables.set("hhea", newHhea);
  const maxp = new Uint8Array(32);
  const mv = new DataView(maxp.buffer);
  mv.setUint32(0, 0x00010000);
  mv.setUint16(4, count);
  mv.setUint16(6, maxPoints);
  mv.setUint16(8, maxContours);
  mv.setUint16(14, 2);
  tables.set("maxp", maxp);
  const post = font.tables.get("post");
  if (post && post.length >= 32) {
    const p = post.slice(0, 32);
    new DataView(p.buffer).setUint32(0, 0x00030000);
    tables.set("post", p);
  }
  return readSfnt(writeSfnt(TRUETYPE, tables));
}
