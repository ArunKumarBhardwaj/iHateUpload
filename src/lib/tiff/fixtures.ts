/** Synthetic pictures the TIFF tests are built from. libtiff.fixture.json holds the same two, saved by libtiff. */

/** 45 by 24, one bit a pixel: a disc, a bar that touches the right edge and some loose dots. */
export function inkPattern(): Uint8Array {
  const out = new Uint8Array(6 * 24);
  for (let y = 0; y < 24; y++) {
    for (let x = 0; x < 45; x++) {
      const on = Math.hypot(x - 14, y - 11) < 9 || (x > 30 && y % 7 < 3) || (x * 7 + y * 13) % 41 === 0;
      if (on) out[y * 6 + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  return out;
}

/** 30 by 20 in colour. */
export function colourPattern(): Uint8Array {
  return new Uint8Array(30 * 20 * 3).map((_, i) => {
    const x = Math.floor(i / 3) % 30;
    const y = Math.floor(i / 90);
    return [x * 8, y * 12, (x * y * 5) % 256][i % 3];
  });
}
