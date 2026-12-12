/** Writes multi-page TIFF files that old fax and archive software can open. */

export type Look = "color" | "gray" | "bw";

export type TiffStrip = { data: Uint8Array; rows: number };

export type TiffPageInfo = {
  width: number;
  height: number;
  look: Look;
  dpi: { x: number; y: number };
  /** Every strip but the last holds this many rows. */
  rowsPerStrip: number;
  strips: TiffStrip[];
};

const HASH_SIZE = 1 << 14;

/** TIFF's LZW, the lossless compression every TIFF reader knows. */
export function lzwTiff(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(Math.ceil(data.length * 1.6) + 16);
  const keys = new Int32Array(HASH_SIZE).fill(-1);
  const values = new Uint16Array(HASH_SIZE);
  let at = 0;
  let held = 0;
  let bits = 0;
  let width = 9;
  let next = 258;
  const put = (code: number) => {
    held = (held << width) | code;
    bits += width;
    while (bits >= 8) {
      bits -= 8;
      out[at++] = held >> bits;
      held &= (1 << bits) - 1;
    }
  };
  put(256);
  if (data.length > 0) {
    let prefix = data[0];
    for (let i = 1; i < data.length; i++) {
      const key = (prefix << 8) | data[i];
      let slot = (Math.imul(key, 0x9e3779b1) >>> 18) & (HASH_SIZE - 1);
      while (keys[slot] !== -1 && keys[slot] !== key) slot = (slot + 1) & (HASH_SIZE - 1);
      if (keys[slot] === key) {
        prefix = values[slot];
        continue;
      }
      put(prefix);
      keys[slot] = key;
      values[slot] = next++;
      if (next === 4094) {
        put(256);
        keys.fill(-1);
        next = 258;
        width = 9;
      } else if (next === 1 << width && width < 12) {
        width++;
      }
      prefix = data[i];
    }
    put(prefix);
    next++;
    if (next === 1 << width && width < 12) width++;
  }
  put(257);
  if (bits > 0) out[at++] = held << (8 - bits);
  return out.slice(0, at);
}

/** Stores each value as its difference from the pixel before, which packs far smaller. */
export function applyPredictor(rows: Uint8Array, stride: number, channels: number) {
  for (let start = 0; start < rows.length; start += stride) {
    for (let i = start + stride - 1; i >= start + channels; i--) rows[i] -= rows[i - channels];
  }
}

export function tiffWriter(software: string) {
  const header = new Uint8Array(8);
  header.set([0x49, 0x49, 42, 0]);
  const parts: Uint8Array[] = [header];
  let length = 8;
  /** Where the address of the next page goes. */
  let link = { bytes: header, at: 4 };
  let pages = 0;

  const add = (bytes: Uint8Array): number => {
    const start = length;
    parts.push(bytes);
    length += bytes.length;
    if (length % 2) {
      parts.push(new Uint8Array(1));
      length++;
    }
    if (length > 0xffffffff) throw new Error("This TIFF would pass 4 GB. Pick a lower resolution or fewer pages.");
    return start;
  };

  return {
    addPage({ width, height, look, dpi, rowsPerStrip, strips }: TiffPageInfo) {
      const offsets = strips.map((strip) => add(strip.data));
      const entries: [tag: number, type: 2 | 3 | 4 | 5, values: number[]][] = [
        [254, 4, [2]],
        [256, 4, [width]],
        [257, 4, [height]],
        [258, 3, look === "color" ? [8, 8, 8] : [look === "gray" ? 8 : 1]],
        [259, 3, [look === "bw" ? 4 : 5]],
        [262, 3, [look === "color" ? 2 : look === "gray" ? 1 : 0]],
        [273, 4, offsets],
        [274, 3, [1]],
        [277, 3, [look === "color" ? 3 : 1]],
        [278, 4, [rowsPerStrip]],
        [279, 4, strips.map((strip) => strip.data.length)],
        [282, 5, [dpi.x]],
        [283, 5, [dpi.y]],
        [284, 3, [1]],
        ...(look === "bw" ? ([[293, 4, [0]]] as [number, 4, number[]][]) : []),
        [296, 3, [2]],
        [305, 2, [...`${software}\0`].map((c) => c.charCodeAt(0))],
        ...(look === "bw" ? [] : ([[317, 3, [2]]] as [number, 3, number[]][])),
      ];
      const size = { 2: 1, 3: 2, 4: 4, 5: 8 };
      const write = (view: DataView, type: 2 | 3 | 4 | 5, values: number[]) =>
        values.forEach((value, i) => {
          if (type === 2) view.setUint8(i, value);
          else if (type === 3) view.setUint16(i * 2, value, true);
          else if (type === 4) view.setUint32(i * 4, value, true);
          else {
            view.setUint32(i * 8, Math.round(value * 100), true);
            view.setUint32(i * 8 + 4, 100, true);
          }
        });
      const directory = new Uint8Array(2 + entries.length * 12 + 4);
      const view = new DataView(directory.buffer);
      view.setUint16(0, entries.length, true);
      entries.forEach(([tag, type, values], i) => {
        const p = 2 + i * 12;
        view.setUint16(p, tag, true);
        view.setUint16(p + 2, type, true);
        view.setUint32(p + 4, values.length, true);
        const bytes = values.length * size[type];
        if (bytes <= 4) {
          write(new DataView(directory.buffer, p + 8, 4), type, values);
        } else {
          const outside = new Uint8Array(bytes);
          write(new DataView(outside.buffer), type, values);
          view.setUint32(p + 8, add(outside), true);
        }
      });
      const at = add(directory);
      new DataView(link.bytes.buffer).setUint32(link.at, at, true);
      link = { bytes: directory, at: directory.length - 4 };
      pages++;
    },
    get pages() {
      return pages;
    },
    finish(): Blob {
      return new Blob(parts as BlobPart[], { type: "image/tiff" });
    },
  };
}
