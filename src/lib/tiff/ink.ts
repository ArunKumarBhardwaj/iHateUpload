/** Page brightness to pure black and white, packed eight pixels to a byte. */
import { binarize } from "@/lib/bilevel";

/** Error diffusion (Floyd and Steinberg): shading becomes a pattern of dots. */
export function dither(luma: Uint8Array, width: number, height: number): Uint8Array {
  const ink = new Uint8Array(width * height);
  let row = new Float32Array(width + 2);
  let next = new Float32Array(width + 2);
  for (let y = 0; y < height; y++) {
    next.fill(0);
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      const want = luma[at] + row[x + 1];
      const dark = want < 128;
      if (dark) ink[at] = 1;
      const miss = want - (dark ? 0 : 255);
      row[x + 2] += (miss * 7) / 16;
      next[x] += (miss * 3) / 16;
      next[x + 1] += (miss * 5) / 16;
      next[x + 2] += miss / 16;
    }
    [row, next] = [next, row];
  }
  return ink;
}

/** Plain text gets clean edges; a page with photos or shading gets dots. */
export function toInk(luma: Uint8Array, width: number, height: number): Uint8Array {
  const text = binarize(luma, width, height);
  const ink = text.bilevel ? text.ink : dither(luma, width, height);
  const stride = (width + 7) >> 3;
  const packed = new Uint8Array(stride * height);
  for (let y = 0, i = 0; y < height; y++) {
    for (let x = 0; x < width; x++, i++) if (ink[i]) packed[y * stride + (x >> 3)] |= 0x80 >> (x & 7);
  }
  return packed;
}
