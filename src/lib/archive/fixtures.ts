/**
 * Archives built byte by byte, for tests: free tools cannot write RAR, and libarchive's 7z writer
 * fails in WASM. Both use "store" (no compression), which is enough to prove the reader end to end.
 */
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

class Bytes {
  parts: number[] = [];
  u8(...v: number[]) { this.parts.push(...v); return this; }
  u16(v: number) { return this.u8(v & 0xff, v >>> 8); }
  u32(v: number) { return this.u16(v & 0xffff).u16(v >>> 16); }
  u64(v: number) { return this.u32(v >>> 0).u32(Math.floor(v / 2 ** 32)); }
  raw(b: Uint8Array) { this.parts.push(...b); return this; }
  get bytes() { return Uint8Array.from(this.parts); }
}

export type Entry = { path: string; data: Uint8Array };
const utf8 = (s: string) => new TextEncoder().encode(s);

/** RAR 4.x, stored. Header CRCs are the low 16 bits of CRC-32 over the header after the CRC field. */
export function rar4(entries: Entry[]): Uint8Array {
  const out = new Bytes().u8(0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x00);
  const block = (body: Bytes) => {
    const b = body.bytes;
    out.u16(crc32(b) & 0xffff).raw(b);
  };
  block(new Bytes().u8(0x73).u16(0).u16(13).u16(0).u32(0));
  for (const { path, data } of entries) {
    const name = utf8(path.replace(/\//g, "\\"));
    const head = new Bytes()
      .u8(0x74).u16(0x8000).u16(32 + name.length)
      .u32(data.length).u32(data.length).u8(2).u32(crc32(data)).u32(0x5a210000).u8(20).u8(0x30)
      .u16(name.length).u32(0x20).raw(name);
    block(head);
    out.raw(data);
  }
  out.u8(0xc4, 0x3d, 0x7b, 0x00, 0x40, 0x07, 0x00);
  return out.bytes;
}

/** 7z's variable-length NUMBER: the first byte's high bits say how many little-endian bytes follow. */
function num7z(v: number): number[] {
  for (let n = 0; n < 8; n++) {
    if (v < 2 ** (7 * (n + 1))) {
      const high = Math.floor(v / 2 ** (8 * n));
      const first = (0xff00 >> n) & 0xff | high;
      const rest = Array.from({ length: n }, (_, i) => Math.floor(v / 2 ** (8 * i)) & 0xff);
      return [first, ...rest];
    }
  }
  throw new Error("too big");
}

/** 7z with one folder using the Copy coder, every file a substream of it. */
export function sevenZip(entries: Entry[]): Uint8Array {
  const packed = new Bytes();
  for (const e of entries) packed.raw(e.data);
  const total = packed.parts.length;
  const h = new Bytes().u8(0x01, 0x04);
  h.u8(0x06, ...num7z(0), ...num7z(1), 0x09, ...num7z(total), 0x00);
  h.u8(0x07, 0x0b, ...num7z(1), 0x00, ...num7z(1), 0x01, 0x00, 0x0c, ...num7z(total), 0x00);
  h.u8(0x08, 0x0d, ...num7z(entries.length), 0x09);
  for (const e of entries.slice(0, -1)) h.u8(...num7z(e.data.length));
  h.u8(0x00, 0x00);
  const names = new Bytes().u8(0x00);
  for (const e of entries) {
    for (const ch of e.path) names.u16(ch.charCodeAt(0));
    names.u16(0);
  }
  h.u8(0x05, ...num7z(entries.length), 0x11, ...num7z(names.parts.length)).raw(names.bytes).u8(0x00, 0x00);
  const header = h.bytes;
  const start = new Bytes().u64(total).u64(header.length).u32(crc32(header)).bytes;
  return new Bytes()
    .u8(0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c, 0x00, 0x04)
    .u32(crc32(start)).raw(start).raw(packed.bytes).raw(header).bytes;
}
