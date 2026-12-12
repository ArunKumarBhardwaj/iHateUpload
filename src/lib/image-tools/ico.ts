/** Packs PNG pictures into one .ico. Every browser and Windows since Vista reads PNG entries. */
export function buildIco(images: { size: number; png: Uint8Array }[]): Uint8Array {
  const head = 6 + 16 * images.length;
  const out = new Uint8Array(head + images.reduce((sum, i) => sum + i.png.length, 0));
  const v = new DataView(out.buffer);
  v.setUint16(2, 1, true);
  v.setUint16(4, images.length, true);
  let at = head;
  images.forEach(({ size, png }, i) => {
    const entry = 6 + i * 16;
    // 0 stands for 256.
    out[entry] = size >= 256 ? 0 : size;
    out[entry + 1] = size >= 256 ? 0 : size;
    v.setUint16(entry + 4, 1, true);
    v.setUint16(entry + 6, 32, true);
    v.setUint32(entry + 8, png.length, true);
    v.setUint32(entry + 12, at, true);
    out.set(png, at);
    at += png.length;
  });
  return out;
}
