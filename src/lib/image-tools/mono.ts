import { otsu } from "@/lib/bilevel";

/**
 * Black and white, three ways: shades of grey, pure two-tone, or two-tone dots
 * that keep the shading (Floyd-Steinberg). Works on RGBA in place and leaves
 * transparency alone.
 */
export type MonoStyle = "gray" | "bw" | "dither";

/** Rec. 601 brightness, the weights photo apps use for a plain grey copy. */
function brightness(d: Uint8ClampedArray, o: number) {
  return (d[o] * 77 + d[o + 1] * 150 + d[o + 2] * 29) >> 8;
}

/** The cut between dark and light that best splits this picture's visible pixels. */
export function autoLevel(d: Uint8ClampedArray): number {
  const hist = new Uint32Array(256);
  for (let o = 0; o < d.length; o += 4) if (d[o + 3] >= 128) hist[brightness(d, o)]++;
  return otsu(hist);
}

/**
 * Turns the pixels black and white. `level` (0-255) is the cut for two-tone:
 * brightness at or below it becomes black. Null picks it from the picture.
 * Returns the cut used, or null for grey and dots.
 */
export function toMono(d: Uint8ClampedArray, width: number, height: number, style: MonoStyle, level: number | null): number | null {
  const count = width * height;
  if (style === "gray") {
    for (let o = 0; o < count * 4; o += 4) {
      const v = brightness(d, o);
      d[o] = d[o + 1] = d[o + 2] = v;
    }
    return null;
  }
  if (style === "bw") {
    const cut = level ?? autoLevel(d);
    for (let o = 0; o < count * 4; o += 4) {
      const v = brightness(d, o) <= cut ? 0 : 255;
      d[o] = d[o + 1] = d[o + 2] = v;
    }
    return cut;
  }
  // Each pixel's rounding error is pushed onto the neighbours still to come.
  const grey = new Float32Array(count);
  for (let p = 0; p < count; p++) grey[p] = brightness(d, p * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x;
      const v = grey[p] < 128 ? 0 : 255;
      const err = grey[p] - v;
      if (x + 1 < width) grey[p + 1] += (err * 7) / 16;
      if (y + 1 < height) {
        if (x > 0) grey[p + width - 1] += (err * 3) / 16;
        grey[p + width] += (err * 5) / 16;
        if (x + 1 < width) grey[p + width + 1] += err / 16;
      }
      const o = p * 4;
      d[o] = d[o + 1] = d[o + 2] = v;
    }
  }
  return null;
}
