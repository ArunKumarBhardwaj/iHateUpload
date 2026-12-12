/** Pixel work on plain RGBA arrays, so it can be tested without a canvas. */

export type Raster = { width: number; height: number; data: Uint8ClampedArray };

export type Rgb = [number, number, number];

export function hexToRgb(hex: string): Rgb {
  const value = /^#?([0-9a-f]{6})$/i.exec(hex)?.[1] ?? "ffffff";
  return [0, 2, 4].map((at) => parseInt(value.slice(at, at + 2), 16)) as Rgb;
}

/** The colour most of the picture's outer edge shares, which is what a plain background is. */
export function edgeColour({ width, height, data }: Raster): Rgb {
  const buckets = new Map<number, { n: number; sum: Rgb }>();
  const look = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    if (data[i + 3] < 128) return;
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
    const bucket = buckets.get(key) ?? { n: 0, sum: [0, 0, 0] as Rgb };
    bucket.n++;
    for (let c = 0; c < 3; c++) bucket.sum[c] += data[i + c];
    buckets.set(key, bucket);
  };
  for (let x = 0; x < width; x++) {
    look(x, 0);
    look(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    look(0, y);
    look(width - 1, y);
  }
  let best: { n: number; sum: Rgb } | null = null;
  for (const bucket of buckets.values()) if (!best || bucket.n > best.n) best = bucket;
  if (!best) return [255, 255, 255];
  const { n, sum } = best;
  return sum.map((v) => Math.round(v / n)) as Rgb;
}

/**
 * Makes one colour see-through, in place. Pixels within `tolerance` (0-100) go
 * fully clear; the next few shades fade, with the background taken back out of
 * their colour so edges do not keep a pale halo.
 */
export function cutColour(
  raster: Raster,
  colour: Rgb,
  tolerance: number,
  reach: "everywhere" | "edges",
) {
  const { width, height, data } = raster;
  const clear = 4 + (tolerance / 100) * 196;
  const soft = 24 + clear * 0.5;
  const distance = (i: number) =>
    Math.max(
      Math.abs(data[i] - colour[0]),
      Math.abs(data[i + 1] - colour[1]),
      Math.abs(data[i + 2] - colour[2]),
    );
  const cut = (p: number) => {
    const i = p * 4;
    const d = distance(i);
    if (d >= clear + soft) return false;
    const keep = d <= clear ? 0 : (d - clear) / soft;
    if (keep === 0) {
      data[i + 3] = 0;
      return true;
    }
    for (let c = 0; c < 3; c++) data[i + c] = (data[i + c] - colour[c] * (1 - keep)) / keep;
    data[i + 3] = data[i + 3] * keep;
    return false;
  };

  if (reach === "everywhere") {
    for (let p = 0; p < width * height; p++) cut(p);
    return;
  }
  // Flood in from the border; soft pixels are faded but stop the flood.
  const seen = new Uint8Array(width * height);
  const stack: number[] = [];
  const push = (p: number) => {
    if (!seen[p]) {
      seen[p] = 1;
      stack.push(p);
    }
  };
  for (let x = 0; x < width; x++) {
    push(x);
    push((height - 1) * width + x);
  }
  for (let y = 0; y < height; y++) {
    push(y * width);
    push(y * width + width - 1);
  }
  while (stack.length > 0) {
    const p = stack.pop()!;
    if (!cut(p)) continue;
    const x = p % width;
    if (x > 0) push(p - 1);
    if (x < width - 1) push(p + 1);
    if (p >= width) push(p - width);
    if (p < width * (height - 1)) push(p + width);
  }
}

/** The box around every visible pixel, or null when nothing is left. */
export function visibleBox({ width, height, data }: Raster) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 8) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/**
 * Cells a hidden area is reduced to. Four across the short side: a line of
 * digits boxed on its own was still readable at eight.
 */
export function mosaicGrid(width: number, height: number) {
  const size = Math.max(1, Math.min(width, height) / 4);
  const cells = (length: number) => Math.max(1, Math.min(24, Math.round(length / size)));
  return { cols: cells(width), rows: cells(height) };
}
