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

/**
 * RAR 5, stored and locked with a password the way WinRAR does it: AES-256-CBC with a key from
 * PBKDF2-HMAC-SHA256, plus the 12-byte password check. `lockNames` also encrypts every header
 * (WinRAR's "Encrypt file names"). Follows the RAR 5.0 archive format notes on rarlab.com.
 */
export async function rar5Locked(entries: Entry[], password: string, lockNames = false): Promise<Uint8Array> {
  const { createCipheriv, createHash, pbkdf2Sync, randomBytes } = await import("node:crypto");
  const LG2 = 15;
  const salt = randomBytes(16);
  const pw = Buffer.from(password, "utf8");
  const key = pbkdf2Sync(pw, salt, 2 ** LG2, 32, "sha256");
  const v2 = pbkdf2Sync(pw, salt, 2 ** LG2 + 32, 32, "sha256");
  const check = new Uint8Array(8);
  for (let i = 0; i < 32; i++) check[i % 8] ^= v2[i];
  const checkSum = createHash("sha256").update(check).digest().subarray(0, 4);
  const aes = (data: Uint8Array, iv: Uint8Array) => {
    const padded = new Uint8Array(Math.ceil(data.length / 16) * 16);
    padded.set(data);
    const c = createCipheriv("aes-256-cbc", key, iv).setAutoPadding(false);
    return new Uint8Array(Buffer.concat([c.update(padded), c.final()]));
  };

  const vint = (n: number) => {
    const out: number[] = [];
    do {
      out.push((n & 0x7f) | (n >= 0x80 ? 0x80 : 0));
      n = Math.floor(n / 0x80);
    } while (n > 0);
    return out;
  };
  /** CRC32, header size, then the body (type onward); data, when there is any, follows it. */
  const header = (body: number[]) => {
    const sized = [...vint(body.length), ...body];
    return new Bytes().u32(crc32(Uint8Array.from(sized))).u8(...sized).bytes;
  };
  const out = new Bytes().u8(0x52, 0x61, 0x72, 0x21, 0x1a, 0x07, 0x01, 0x00);
  const put = (h: Uint8Array) => {
    if (!lockNames) return out.raw(h);
    const iv = randomBytes(16);
    return out.raw(iv).raw(aes(h, iv));
  };
  if (lockNames) {
    // Archive encryption header: version 0 (AES-256), flag 1 (password check present).
    out.raw(header([4, 0, 0, 1, LG2, ...salt, ...check, ...checkSum]));
  }
  put(header([1, 0, 0]));
  for (const { path, data } of entries) {
    const iv = randomBytes(16);
    const packed = aes(data, iv);
    const crypt = [0x01, 0, 0x01, LG2, ...salt, ...iv, ...check, ...checkSum];
    const extra = [...vint(crypt.length), ...crypt];
    const name = utf8(path);
    // Flags: extra area and data area. File flags 0x4: CRC32 present. Method 0 (store), Unix host.
    const body = [
      2, 0x03, ...vint(extra.length), ...vint(packed.length),
      0x04, ...vint(data.length), ...vint(0o644),
      ...new Bytes().u32(crc32(data)).bytes,
      0, 1, ...vint(name.length), ...name, ...extra,
    ];
    put(header(body));
    out.raw(packed);
  }
  put(header([5, 0, 0]));
  return out.bytes;
}
