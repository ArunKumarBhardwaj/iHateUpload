/** Reads TIFF files: every page, every common compression, in strips or tiles. */
import { unzlibSync } from "fflate";
import { decodeFax } from "./ccitt";

/** A page's picture, in the smallest form that holds it without loss. */
export type TiffPicture =
  /** Packed eight to a byte, set bit = black. */
  | { kind: "bits"; data: Uint8Array }
  | { kind: "gray"; data: Uint8Array }
  | { kind: "rgb"; data: Uint8Array }
  /** A whole JPEG file. Nothing is gained by opening it. */
  | { kind: "jpeg"; data: Uint8Array };

export type TiffPage = {
  width: number;
  height: number;
  /** Dots per inch, when the file says so. */
  dpi: { x: number; y: number } | null;
  /** EXIF numbering: 1 is upright. */
  orientation: number;
  load: () => Promise<{ picture: TiffPicture; note?: string }>;
};

/** Opens a JPEG into RGB, three bytes a pixel. */
export type OpenJpeg = (jpeg: Uint8Array) => Promise<{ width: number; height: number; rgb: Uint8Array }>;

const TAG = {
  subfile: 254,
  width: 256,
  height: 257,
  bits: 258,
  compression: 259,
  photometric: 262,
  fillOrder: 266,
  stripOffsets: 273,
  orientation: 274,
  samples: 277,
  rowsPerStrip: 278,
  stripSizes: 279,
  xRes: 282,
  yRes: 283,
  planar: 284,
  t4: 292,
  resUnit: 296,
  predictor: 317,
  palette: 320,
  tileWidth: 322,
  tileHeight: 323,
  tileOffsets: 324,
  tileSizes: 325,
  extra: 338,
  sampleFormat: 339,
  jpegTables: 347,
  oldJpeg: 513,
  oldJpegLength: 514,
} as const;

const COMPRESSION_NAMES: Record<number, string> = {
  34661: "JBIG",
  34712: "JPEG 2000",
  34887: "LERC",
  34925: "LZMA",
  50000: "Zstandard",
  50001: "WebP",
};

type Tags = Map<number, number[]>;

const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 6: 1, 7: 1, 8: 2, 9: 4, 10: 8, 11: 4, 12: 8, 13: 4, 16: 8, 17: 8, 18: 8 };

function readDirectories(bytes: Uint8Array): Tags[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const mark = bytes.length >= 8 ? view.getUint16(0) : 0;
  const little = mark === 0x4949;
  if (!little && mark !== 0x4d4d) throw new Error("is not a TIFF file");
  const version = view.getUint16(2, little);
  if (version !== 42 && version !== 43) throw new Error("is not a TIFF file");
  const big = version === 43;
  const word = (at: number) => (big ? Number(view.getBigUint64(at, little)) : view.getUint32(at, little));
  const entrySize = big ? 20 : 12;
  const inline = big ? 8 : 4;

  const directories: Tags[] = [];
  const seen = new Set<number>();
  let at = word(big ? 8 : 4);
  while (at > 0 && at < bytes.length && !seen.has(at)) {
    seen.add(at);
    const tags: Tags = new Map();
    try {
      const count = big ? word(at) : view.getUint16(at, little);
      let p = at + (big ? 8 : 2);
      for (let i = 0; i < count; i++, p += entrySize) {
        const tag = view.getUint16(p, little);
        const type = view.getUint16(p + 2, little);
        const n = word(p + 4);
        const size = TYPE_SIZE[type];
        const field = p + 4 + (big ? 8 : 4);
        const start = size && n * size <= inline ? field : size ? word(field) : 0;
        if (!size || start + n * size > bytes.length) continue;
        const values: number[] = new Array(n);
        for (let k = 0; k < n; k++) {
          const v = start + k * size;
          values[k] =
            type === 5 ? view.getUint32(v, little) / (view.getUint32(v + 4, little) || 1)
            : size === 1 ? bytes[v]
            : size === 2 ? view.getUint16(v, little)
            : size === 4 ? view.getUint32(v, little)
            : Number(view.getBigUint64(v, little));
        }
        tags.set(tag, values);
      }
      at = word(p);
    } catch {
      // A file cut short: keep the pages before the cut.
      break;
    }
    directories.push(tags);
  }
  return directories;
}

function unpackBits(data: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  let at = 0;
  for (let i = 0; i < data.length && at < size; ) {
    const n = (data[i++] << 24) >> 24;
    if (n >= 0) {
      out.set(data.subarray(i, Math.min(i + n + 1, i + size - at)), at);
      i += n + 1;
      at += n + 1;
    } else if (n !== -128) {
      out.fill(data[i++], at, at + 1 - n);
      at += 1 - n;
    }
  }
  return out;
}

/** TIFF's LZW: top bit first, and codes widen one step early. */
export function unLzw(data: Uint8Array, size: number): Uint8Array {
  const out = new Uint8Array(size);
  // Each entry is a stretch of what was already written.
  const from = new Uint32Array(4097);
  const length = new Uint16Array(4097);
  let next = 258;
  let width = 9;
  let previous = -1;
  let held = 0;
  let bits = 0;
  let at = 0;
  let lastAt = 0;
  for (let i = 0; i < data.length && at < size; ) {
    while (bits < width && i < data.length) {
      held = ((held << 8) | data[i++]) & 0xffffff;
      bits += 8;
    }
    while (bits >= width && at < size) {
      const code = (held >> (bits - width)) & ((1 << width) - 1);
      bits -= width;
      if (code === 257) return out;
      if (code === 256) {
        next = 258;
        width = 9;
        previous = -1;
        continue;
      }
      const start = at;
      if (code < 256) {
        out[at++] = code;
      } else {
        if (previous < 0 || code > next) throw new Error("has a damaged page");
        // The code being defined right now is the last string plus its own first letter.
        const source = code === next ? lastAt : from[code];
        const n = code === next ? start - lastAt + 1 : length[code];
        for (let k = 0; k < n && at < size; k++) out[at++] = out[source + k];
      }
      if (previous >= 0 && next < 4096) {
        from[next] = lastAt;
        length[next] = start - lastAt + 1;
        next++;
      }
      if (next + 1 >= 1 << width && width < 12) width++;
      previous = code;
      lastAt = start;
    }
  }
  return out;
}

function reverseBits(data: Uint8Array): Uint8Array {
  return data.map((b) => {
    let v = ((b & 0xf0) >> 4) | ((b & 0x0f) << 4);
    v = ((v & 0xcc) >> 2) | ((v & 0x33) << 2);
    return ((v & 0xaa) >> 1) | ((v & 0x55) << 1);
  });
}

/**
 * A JPEG strip leaves its tables in the directory, so they go back in. The
 * Adobe mark says whether its three channels are RGB or YCbCr.
 */
function wholeJpeg(strip: Uint8Array, tables: number[] | undefined, isRgb: boolean): Uint8Array {
  const middle = tables && tables.length > 4 ? Uint8Array.from(tables.slice(2, -2)) : new Uint8Array(0);
  const adobe = isRgb
    ? Uint8Array.from([0xff, 0xee, 0, 14, 0x41, 0x64, 0x6f, 0x62, 0x65, 0, 100, 0, 0, 0, 0, 0])
    : new Uint8Array(0);
  const body = strip[0] === 0xff && strip[1] === 0xd8 ? strip.subarray(2) : strip;
  const out = new Uint8Array(2 + adobe.length + middle.length + body.length);
  out.set([0xff, 0xd8]);
  out.set(adobe, 2);
  out.set(middle, 2 + adobe.length);
  out.set(body, 2 + adobe.length + middle.length);
  return out;
}

function pageOf(bytes: Uint8Array, tags: Tags, openJpeg: OpenJpeg): TiffPage | null {
  const one = (tag: number, fallback: number) => tags.get(tag)?.[0] ?? fallback;
  const width = one(TAG.width, 0);
  const height = one(TAG.height, 0);
  if (!width || !height) return null;

  const unit = one(TAG.resUnit, 2);
  const perInch = unit === 2 ? 1 : unit === 3 ? 2.54 : 0;
  const x = one(TAG.xRes, 0) * perInch;
  const y = (one(TAG.yRes, 0) || one(TAG.xRes, 0)) * perInch;
  const sane = (n: number) => n >= 30 && n <= 10000;

  const load = async (): Promise<{ picture: TiffPicture; note?: string }> => {
    const compression = one(TAG.compression, 1);
    const photometric = one(TAG.photometric, 1);
    const samples = one(TAG.samples, 1);
    const depth = one(TAG.bits, 1);
    const format = one(TAG.sampleFormat, 1);
    const planar = one(TAG.planar, 1) === 2 && samples > 1;
    const predictor = one(TAG.predictor, 1);
    const little = bytes[0] === 0x49;
    const isJpeg = compression === 7 || compression === 6;
    if (COMPRESSION_NAMES[compression]) {
      throw new Error(`uses ${COMPRESSION_NAMES[compression]} compression, which cannot be read here`);
    }
    if (![1, 2, 3, 4, 5, 6, 7, 8, 32773, 32946].includes(compression)) {
      throw new Error(`uses a compression that cannot be read here (type ${compression})`);
    }
    if (![1, 2, 4, 8, 16].includes(depth) || format > 2) {
      throw new Error("stores measurements rather than colours, so it cannot be shown as a page");
    }
    if (photometric > 6 || photometric === 4 || (photometric === 6 && !isJpeg)) throw new Error("uses a colour type that cannot be read here");
    if (isJpeg && photometric === 5) throw new Error("holds a CMYK JPEG, which cannot be read here");

    // Old-style JPEG kept one ordinary JPEG file inside.
    if (compression === 6) {
      const start = one(TAG.oldJpeg, 0);
      const jpeg = bytes.subarray(start, start + one(TAG.oldJpegLength, 0) || undefined);
      if (!start || jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error("uses an early kind of JPEG that cannot be read here");
      return { picture: { kind: "jpeg", data: jpeg.slice() } };
    }

    const tiled = tags.has(TAG.tileOffsets);
    const blockW = tiled ? one(TAG.tileWidth, width) : width;
    const blockH = tiled ? one(TAG.tileHeight, height) : Math.min(height, one(TAG.rowsPerStrip, height) || height);
    const offsets = tags.get(tiled ? TAG.tileOffsets : TAG.stripOffsets) ?? [];
    const sizes = tags.get(tiled ? TAG.tileSizes : TAG.stripSizes) ?? [];
    if (offsets.length === 0) throw new Error("has a page with no picture in it");
    const across = Math.ceil(width / blockW);
    const down = Math.ceil(height / blockH);
    const tables = tags.get(TAG.jpegTables);
    const rgbJpeg = photometric === 2;
    const rawBlock = (i: number) => {
      const start = offsets[i] ?? 0;
      const raw = bytes.subarray(start, sizes[i] ? start + sizes[i] : undefined);
      return one(TAG.fillOrder, 1) === 2 && compression !== 7 ? reverseBits(raw) : raw;
    };

    if (isJpeg && offsets.length === 1 && !tiled) {
      return { picture: { kind: "jpeg", data: wholeJpeg(rawBlock(0), tables, rgbJpeg) } };
    }
    if (isJpeg && planar) throw new Error("stores its colours apart as JPEG, which cannot be read here");

    // Black and white stays one bit a pixel from end to end.
    if (depth === 1 && samples === 1 && photometric < 2) {
      const stride = (width + 7) >> 3;
      const packed = new Uint8Array(stride * height);
      let damaged = false;
      for (let i = 0; i < across * down; i++) {
        const top = Math.floor(i / across) * blockH;
        const left = (i % across) * blockW;
        const rows = tiled ? blockH : Math.min(blockH, height - top);
        const blockStride = (blockW + 7) >> 3;
        let block: Uint8Array;
        if (compression >= 2 && compression <= 4) {
          const fax = decodeFax(rawBlock(i), blockW, rows, {
            scheme: compression as 2 | 3 | 4,
            twoDimensional: (one(TAG.t4, 0) & 1) === 1,
          });
          damaged ||= fax.rows < rows;
          block = photometric === 0 ? fax.packed : fax.packed.map((b) => ~b);
        } else {
          block = expand(rawBlock(i), compression, blockStride * rows);
          if (photometric === 1) block = block.map((b) => ~b);
        }
        // Tile widths are whole bytes, so rows copy straight across.
        const bytesWide = Math.min(blockStride, stride - (left >> 3));
        for (let row = 0; row < Math.min(rows, height - top); row++) {
          packed.set(block.subarray(row * blockStride, row * blockStride + bytesWide), (top + row) * stride + (left >> 3));
        }
      }
      // Spare bits past the right edge would count as ink.
      if (width & 7) {
        const keep = 0xff00 >> (width & 7);
        for (let row = 0; row < height; row++) packed[row * stride + stride - 1] &= keep;
      }
      return {
        picture: { kind: "bits", data: packed },
        note: damaged ? "is damaged, so part of it is blank" : undefined,
      };
    }
    if (compression >= 2 && compression <= 4) throw new Error("has fax data in a colour page");

    const gray = photometric < 2 && !isJpeg;
    const channels = gray ? 1 : 3;
    const out = new Uint8Array(width * height * channels);
    const palette = photometric === 3 ? tags.get(TAG.palette) : undefined;
    if (photometric === 3 && !palette) throw new Error("has lost its colour table");
    const wide = palette?.some((v) => v > 255) ?? false;
    const colours = photometric === 5 ? 4 : channels === 3 && !palette ? 3 : 1;
    const extra = one(TAG.extra, 0);
    const alphaAt = samples > colours && (extra === 1 || extra === 2) ? colours : -1;
    const perBlock = planar ? 1 : samples;
    const blockStride = Math.ceil((blockW * perBlock * depth) / 8);
    const top8 = 255 / (2 ** Math.min(depth, 8) - 1);
    const planes = planar ? samples : 1;

    for (let i = 0; i < across * down; i++) {
      const top = Math.floor(i / across) * blockH;
      const left = (i % across) * blockW;
      const rows = Math.min(blockH, height - top);
      const columns = Math.min(blockW, width - left);

      if (isJpeg) {
        const { width: w, height: h, rgb } = await openJpeg(wholeJpeg(rawBlock(i), tables, rgbJpeg));
        for (let row = 0; row < Math.min(rows, h); row++) {
          out.set(
            rgb.subarray(row * w * 3, (row * w + Math.min(columns, w)) * 3),
            ((top + row) * width + left) * 3,
          );
        }
        continue;
      }

      const blocks = Array.from({ length: planes }, (_, plane) => {
        const data = expand(rawBlock(i + plane * across * down), compression, blockStride * (tiled ? blockH : rows));
        if (predictor === 2) undoPredictor(data, blockStride, perBlock, depth, little);
        return data;
      });
      const value = (row: number, column: number, sample: number): number => {
        const data = blocks[planar ? sample : 0];
        const index = planar ? column : column * samples + sample;
        const base = row * blockStride;
        if (depth === 8) return data[base + index];
        // The top byte of sixteen bits is all a page can show.
        if (depth === 16) return data[base + index * 2 + (little ? 1 : 0)];
        const bit = index * depth;
        return (data[base + (bit >> 3)] >> (8 - depth - (bit & 7))) & ((1 << depth) - 1);
      };
      const entries = palette ? palette.length / 3 : 0;

      for (let row = 0; row < rows; row++) {
        let o = ((top + row) * width + left) * channels;
        for (let column = 0; column < columns; column++, o += channels) {
          // See-through parts sit on white paper. Type 1 has its colour already dimmed.
          const a = alphaAt < 0 ? 255 : value(row, column, alphaAt);
          const paper = (c: number) =>
            a === 255 ? c : extra === 1 ? Math.min(255, c + 255 - a) : Math.round((c * a + 255 * (255 - a)) / 255);
          if (gray) {
            const v = value(row, column, 0) * (depth < 8 ? top8 : 1);
            out[o] = paper(photometric === 0 ? 255 - v : v);
          } else if (palette) {
            const p = value(row, column, 0);
            for (let c = 0; c < 3; c++) out[o + c] = paper(wide ? palette[p + c * entries] >> 8 : palette[p + c * entries]);
          } else if (photometric === 5) {
            const k = 255 - value(row, column, 3);
            for (let c = 0; c < 3; c++) out[o + c] = ((255 - value(row, column, c)) * k) / 255;
          } else {
            for (let c = 0; c < 3; c++) out[o + c] = paper(value(row, column, c) * (depth < 8 ? top8 : 1));
          }
        }
      }
    }
    return { picture: { kind: gray ? "gray" : "rgb", data: out } };
  };

  return {
    width,
    height,
    dpi: sane(x) && sane(y) ? { x, y } : null,
    orientation: one(TAG.orientation, 1),
    load,
  };
}

function expand(raw: Uint8Array, compression: number, size: number): Uint8Array {
  let data: Uint8Array;
  if (compression === 5) data = unLzw(raw, size);
  else if (compression === 32773) data = unpackBits(raw, size);
  else if (compression === 8 || compression === 32946) data = unzlibSync(raw);
  else data = raw;
  if (data.length >= size && compression !== 1) return data;
  // Short strips read as blank instead of failing; raw data is copied because it gets edited.
  const full = new Uint8Array(size);
  full.set(data.subarray(0, size));
  return full;
}

/** Each value was stored as its difference from the one to its left. */
function undoPredictor(data: Uint8Array, stride: number, samples: number, depth: number, little: boolean) {
  const rows = Math.floor(data.length / stride);
  for (let row = 0; row < rows; row++) {
    const start = row * stride;
    if (depth === 8) {
      for (let i = start + samples; i < start + stride; i++) data[i] += data[i - samples];
    } else if (depth === 16) {
      const [hi, lo] = little ? [1, 0] : [0, 1];
      for (let i = start + samples * 2; i + 1 < start + stride; i += 2) {
        const b = i - samples * 2;
        const sum = ((data[i + hi] + data[b + hi]) << 8) + data[i + lo] + data[b + lo];
        data[i + hi] = sum >> 8;
        data[i + lo] = sum;
      }
    }
  }
}

/** The pages of a TIFF, in order. Thumbnails and masks kept beside them are left out. */
export function openTiff(bytes: Uint8Array, openJpeg: OpenJpeg): TiffPage[] {
  const directories = readDirectories(bytes);
  const real = directories.filter((tags) => ((tags.get(TAG.subfile)?.[0] ?? 0) & 5) === 0);
  const pages = (real.length > 0 ? real : directories)
    .map((tags) => pageOf(bytes, tags, openJpeg))
    .filter((page): page is TiffPage => page !== null);
  if (pages.length === 0) throw new Error("has no pages that can be read");
  return pages;
}
