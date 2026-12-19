/**
 * Image to SVG: colours are reduced with median cut, each colour's area is traced along the
 * pixel edges, the stair steps are straightened, and gentle turns become curves while sharp
 * corners stay sharp. Layers are stacked, biggest colour first, so no gaps show between shapes.
 */
import { paletteOf } from "@/lib/palette/palette";

export type Px = { data: ArrayLike<number>; width: number; height: number };
export type Point = [number, number];
export type TraceColours = "bw" | 4 | 8 | 16;

/** Loops smaller than this, in square pixels, are specks, not shapes. */
const SPECK = 6;
/** How far a straightened line may stray from the pixel edges. */
const STRAY = 0.8;
/** Turns sharper than this stay corners; gentler ones become curves. */
const CORNER = (62 * Math.PI) / 180;

/* ---------- outlines ---------- */

/**
 * Every closed outline of a mask, along pixel edges, with the inside on the right (screen
 * coordinates, y down). Outer edges run clockwise and holes the other way, so even-odd
 * filling draws them right. Points are kept only where the direction changes.
 */
export function outlines(mask: Uint8Array, width: number, height: number): Point[][] {
  const W = width + 1;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
  // Up to two edges leave a grid corner; direction 0 right, 1 down, 2 left, 3 up.
  const out = new Int8Array(W * (height + 1) * 2).fill(-1);
  const add = (x: number, y: number, dir: number) => {
    const v = (y * W + x) * 2;
    out[out[v] < 0 ? v : v + 1] = dir;
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x, y - 1)) add(x, y, 0);
      if (!inside(x + 1, y)) add(x + 1, y, 1);
      if (!inside(x, y + 1)) add(x + 1, y + 1, 2);
      if (!inside(x - 1, y)) add(x, y + 1, 3);
    }
  }
  const DX = [1, 0, -1, 0];
  const DY = [0, 1, 0, -1];
  const loops: Point[][] = [];
  for (let start = 0; start < out.length; start++) {
    if (out[start] < 0) continue;
    const v0 = start >> 1;
    let x = v0 % W;
    let y = (v0 / W) | 0;
    let dir = out[start];
    out[start] = -1;
    const loop: Point[] = [[x, y]];
    const sx = x;
    const sy = y;
    for (;;) {
      x += DX[dir];
      y += DY[dir];
      if (x === sx && y === sy) break;
      const v = (y * W + x) * 2;
      // Where two outlines touch at a corner, turn right, so each stays its own loop.
      const a = out[v];
      const b = out[v + 1];
      const pick = a < 0 ? v + 1 : b < 0 ? v : (b - dir + 4) % 4 === 1 ? v + 1 : v;
      const next = out[pick];
      out[pick] = -1;
      if (next !== dir) loop.push([x, y]);
      dir = next;
    }
    loops.push(dropStraight(loop));
  }
  return loops;
}

function dropStraight(loop: Point[]): Point[] {
  const kept = loop.filter((p, i) => {
    const a = loop[(i + loop.length - 1) % loop.length];
    const b = loop[(i + 1) % loop.length];
    return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) !== 0;
  });
  return kept.length >= 3 ? kept : loop;
}

/** Signed area; positive for the clockwise (on screen) outer edges `outlines` makes. */
export function area(loop: Point[]): number {
  let sum = 0;
  for (let i = 0; i < loop.length; i++) {
    const [x1, y1] = loop[i];
    const [x2, y2] = loop[(i + 1) % loop.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2;
}

/* ---------- straightening and curves ---------- */

function strayOf(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy);
  if (len === 0) return Math.hypot(p[0] - a[0], p[1] - a[1]);
  return Math.abs(dy * p[0] - dx * p[1] + b[0] * a[1] - b[1] * a[0]) / len;
}

/** Ramer–Douglas–Peucker on an open run: the stair steps of a slope become one line. */
function straighten(points: Point[], from: number, to: number, keep: boolean[]) {
  let far = -1;
  let farStray = STRAY;
  for (let i = from + 1; i < to; i++) {
    const s = strayOf(points[i], points[from], points[to]);
    if (s > farStray) {
      far = i;
      farStray = s;
    }
  }
  if (far < 0) return;
  keep[far] = true;
  straighten(points, from, far, keep);
  straighten(points, far, to, keep);
}

export function simplify(loop: Point[]): Point[] {
  if (loop.length <= 4) return loop;
  // Split the loop at the point farthest from the first, and straighten both halves.
  let far = 0;
  let farDist = -1;
  for (let i = 1; i < loop.length; i++) {
    const d = (loop[i][0] - loop[0][0]) ** 2 + (loop[i][1] - loop[0][1]) ** 2;
    if (d > farDist) {
      far = i;
      farDist = d;
    }
  }
  const ring = [...loop, loop[0]];
  const keep = ring.map((_, i) => i === 0 || i === far || i === ring.length - 1);
  straighten(ring, 0, far, keep);
  straighten(ring, far, ring.length - 1, keep);
  const kept = ring.slice(0, -1).filter((_, i) => keep[i]);
  return kept.length >= 3 ? kept : loop;
}

const n = (v: number) => (Math.round(v * 10) / 10).toString();

/** One closed path: corners as corners, gentle turns as curves through the edge midpoints. */
export function pathOf(loop: Point[], scale = 1): string {
  const s = (p: Point) => `${n(p[0] * scale)} ${n(p[1] * scale)}`;
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const len = loop.length;
  const turn = (i: number) => {
    const a = loop[(i + len - 1) % len];
    const p = loop[i];
    const b = loop[(i + 1) % len];
    const t = Math.atan2(b[1] - p[1], b[0] - p[0]) - Math.atan2(p[1] - a[1], p[0] - a[0]);
    return Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
  };
  let d = `M${s(mid(loop[len - 1], loop[0]))}`;
  for (let i = 0; i < len; i++) {
    const p = loop[i];
    d += turn(i) > CORNER ? `L${s(p)}` : `Q${s(p)} ${s(mid(p, loop[(i + 1) % len]))}`;
  }
  return `${d}Z`;
}

/* ---------- colours ---------- */

/** Otsu's threshold on brightness: the split that best separates ink from paper. */
function otsu(levels: Uint32Array, total: number): number {
  let sum = 0;
  for (let i = 0; i < 256; i++) sum += i * levels[i];
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let pick = 128;
  for (let t = 0; t < 256; t++) {
    wB += levels[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * levels[t];
    const between = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2;
    if (between > best) {
      best = between;
      pick = t;
    }
  }
  return pick;
}

type Swatch = ReturnType<typeof paletteOf>[number];

/**
 * Smoothed edges between two colours hold every mix of them, and median cut can spend a colour
 * on those mixes. A small colour that sits on the line between two bigger ones is such a mix:
 * left in, it would trace as a thin fringe around every shape.
 */
export function withoutBlends(swatches: Swatch[]): Swatch[] {
  return swatches.filter((c, k) => {
    if (c.share >= 0.05) return true;
    for (let a = 0; a < k; a++) {
      for (let b = a + 1; b < k; b++) {
        const A = swatches[a].rgb;
        const B = swatches[b].rgb;
        const ab = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
        const len = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
        if (len === 0) continue;
        const t = ((c.rgb[0] - A[0]) * ab[0] + (c.rgb[1] - A[1]) * ab[1] + (c.rgb[2] - A[2]) * ab[2]) / len;
        if (t <= 0.05 || t >= 0.95) continue;
        const off = Math.hypot(A[0] + t * ab[0] - c.rgb[0], A[1] + t * ab[1] - c.rgb[1], A[2] + t * ab[2] - c.rgb[2]);
        if (off < 14) return false;
      }
    }
    return true;
  });
}

/** A colour index for every pixel, -1 where it is see-through, and the colours themselves. */
export function quantize(px: Px, colours: TraceColours): { labels: Int16Array; palette: string[] } {
  const total = px.width * px.height;
  const labels = new Int16Array(total).fill(-1);
  const d = px.data;
  if (colours === "bw") {
    const levels = new Uint32Array(256);
    let seen = 0;
    const lum = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      if (d[i * 4 + 3] < 128) continue;
      lum[i] = Math.round(0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]);
      levels[lum[i]]++;
      seen++;
    }
    const cut = otsu(levels, seen);
    for (let i = 0; i < total; i++) if (d[i * 4 + 3] >= 128) labels[i] = lum[i] <= cut ? 0 : 1;
    return { labels, palette: ["#000000", "#ffffff"] };
  }
  const swatches = withoutBlends(paletteOf(px, colours));
  const rgb = swatches.map((s) => s.rgb);
  const memo = new Map<number, number>();
  for (let i = 0; i < total; i++) {
    if (d[i * 4 + 3] < 128) continue;
    const key = (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2];
    let best = memo.get(key);
    if (best === undefined) {
      let bestDist = Infinity;
      best = 0;
      for (let k = 0; k < rgb.length; k++) {
        const dist = (rgb[k][0] - d[i * 4]) ** 2 + (rgb[k][1] - d[i * 4 + 1]) ** 2 + (rgb[k][2] - d[i * 4 + 2]) ** 2;
        if (dist < bestDist) {
          bestDist = dist;
          best = k;
        }
      }
      memo.set(key, best);
    }
    labels[i] = best;
  }
  return { labels, palette: swatches.map((s) => s.hex) };
}

/** Each pixel takes the most common colour around it: blended edges and lone specks go. */
export function smoothLabels(labels: Int16Array, width: number, height: number, colours: number): Int16Array {
  const out = new Int16Array(labels.length);
  const counts = new Int32Array(colours + 1);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      counts.fill(0);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = Math.min(width - 1, Math.max(0, x + dx));
          const yy = Math.min(height - 1, Math.max(0, y + dy));
          counts[labels[yy * width + xx] + 1]++;
        }
      }
      const own = labels[y * width + x];
      let best = own;
      let bestCount = counts[own + 1];
      for (let k = -1; k < colours; k++) {
        if (counts[k + 1] > bestCount) {
          best = k;
          bestCount = counts[k + 1];
        }
      }
      out[y * width + x] = best;
    }
  }
  return out;
}

/* ---------- the whole picture ---------- */

export type Traced = { svg: string; colours: number; shapes: number };

export function traceToSvg(px: Px, colours: TraceColours, size: { width: number; height: number } = px): Traced {
  const { width, height } = px;
  const quantized = quantize(px, colours);
  const labels = smoothLabels(quantized.labels, width, height, quantized.palette.length);
  const count = new Array<number>(quantized.palette.length).fill(0);
  let clear = 0;
  for (const l of labels) {
    if (l < 0) clear++;
    else count[l]++;
  }
  // Biggest colour first; each layer covers every smaller colour too, so the edges between them
  // are painted twice rather than left as hairline gaps.
  let order = count.map((c, k) => k).filter((k) => count[k] > 0).sort((a, b) => count[b] - count[a]);
  // Black and white keeps only the ink, on a see-through background, ready for a cutter or a stamp.
  if (colours === "bw") order = order.includes(1) ? [1, ...order.filter((k) => k !== 1)] : order;
  const rank = new Int16Array(quantized.palette.length).fill(-1);
  order.forEach((k, i) => (rank[k] = i));

  const scale = size.width / width;
  const parts: string[] = [];
  let shapes = 0;
  const mask = new Uint8Array(width * height);
  order.forEach((k, i) => {
    const fill = quantized.palette[k];
    if (colours === "bw" && k === 1) return;
    if (i === 0 && clear === 0) {
      parts.push(`<rect width="${n(size.width)}" height="${n(size.height)}" fill="${fill}"/>`);
      shapes++;
      return;
    }
    for (let p = 0; p < labels.length; p++) mask[p] = labels[p] >= 0 && rank[labels[p]] >= i ? 1 : 0;
    const d = outlines(mask, width, height)
      .filter((loop) => Math.abs(area(loop)) >= SPECK)
      .map((loop) => pathOf(simplify(loop), scale));
    if (d.length === 0) return;
    shapes += d.length;
    parts.push(`<path fill="${fill}" fill-rule="evenodd" d="${d.join("")}"/>`);
  });
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${n(size.width)}" height="${n(size.height)}" viewBox="0 0 ${n(size.width)} ${n(size.height)}">` +
    parts.join("") +
    `</svg>\n`;
  return { svg, colours: colours === "bw" ? 1 : order.length, shapes };
}
