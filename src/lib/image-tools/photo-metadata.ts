/**
 * Reads what a photo gives away (place, time, camera, owner) and cuts it out
 * of JPEG, PNG and WebP files without touching a pixel.
 */

export type PhotoKind = "jpeg" | "png" | "webp" | "other";

export type PhotoFinding = {
  label: string;
  value: string;
  /** Says where, when or who, so the panel shows it first. */
  sensitive: boolean;
};

export type CleanResult = {
  bytes: Uint8Array;
  /** Bytes of metadata cut out. */
  removed: number;
};

export function photoKind(b: Uint8Array): PhotoKind {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "png";
  if (ascii(b, 0, 4) === "RIFF" && ascii(b, 8, 4) === "WEBP") return "webp";
  return "other";
}

function ascii(b: Uint8Array, at: number, length: number): string {
  let out = "";
  for (let i = at; i < Math.min(at + length, b.length); i++) out += String.fromCharCode(b[i]);
  return out;
}

function view(b: Uint8Array) {
  return new DataView(b.buffer, b.byteOffset, b.byteLength);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

/* ---------- walking the containers ---------- */

type Segment = { marker: number; start: number; end: number };

/** The header segments of a JPEG up to the end of the picture. Anything after `eoi` is not the picture. */
function jpegSegments(b: Uint8Array): { segments: Segment[]; eoi: number } {
  const segments: Segment[] = [];
  let at = 2;
  while (at + 4 <= b.length) {
    if (b[at] !== 0xff) throw new Error("This JPEG is damaged.");
    const marker = b[at + 1];
    if (marker === 0xff) {
      at++;
      continue;
    }
    if (marker === 0xd9) return { segments, eoi: at + 2 };
    const end = at + 2 + ((b[at + 2] << 8) | b[at + 3]);
    if (end > b.length) throw new Error("This JPEG is cut off.");
    let stop = end;
    if (marker === 0xda) {
      // Compressed data runs until a marker that is neither a stuffed 0xff nor a restart.
      while (stop + 1 < b.length) {
        const next = b[stop + 1];
        if (b[stop] === 0xff && next !== 0 && next !== 0xff && !(next >= 0xd0 && next <= 0xd7)) break;
        stop++;
      }
      if (stop + 1 >= b.length) {
        segments.push({ marker, start: at, end: b.length });
        return { segments, eoi: b.length };
      }
    }
    segments.push({ marker, start: at, end: stop });
    at = stop;
  }
  return { segments, eoi: Math.min(at + 2, b.length) };
}

type Chunk = { type: string; start: number; dataStart: number; dataEnd: number; end: number };

function pngChunks(b: Uint8Array): Chunk[] {
  const v = view(b);
  const chunks: Chunk[] = [];
  let at = 8;
  while (at + 12 <= b.length) {
    const length = v.getUint32(at);
    const end = at + 12 + length;
    if (end > b.length) throw new Error("This PNG is cut off.");
    const type = ascii(b, at + 4, 4);
    chunks.push({ type, start: at, dataStart: at + 8, dataEnd: at + 8 + length, end });
    at = end;
    if (type === "IEND") break;
  }
  return chunks;
}

function webpChunks(b: Uint8Array, from = 12, stop = Math.min(b.length, 8 + view(b).getUint32(4, true))): Chunk[] {
  const v = view(b);
  const chunks: Chunk[] = [];
  let at = from;
  while (at + 8 <= stop) {
    const length = v.getUint32(at + 4, true);
    const dataEnd = at + 8 + length;
    if (dataEnd > b.length) throw new Error("This WebP is cut off.");
    const end = Math.min(dataEnd + (length & 1), b.length);
    chunks.push({ type: ascii(b, at, 4), start: at, dataStart: at + 8, dataEnd, end });
    at = end;
  }
  return chunks;
}

/* ---------- EXIF ---------- */

const EXIF_HEAD = "Exif\0\0";

type ExifValue = string | number[];

/** Every tag in IFD0, the Exif IFD and the GPS IFD. Broken offsets are skipped, never followed. */
function readExif(tiff: Uint8Array): Map<string, ExifValue> {
  const tags = new Map<string, ExifValue>();
  if (tiff.length < 8) return tags;
  const little = ascii(tiff, 0, 2) === "II";
  if (!little && ascii(tiff, 0, 2) !== "MM") return tags;
  const v = view(tiff);
  const SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

  const readIfd = (offset: number, name: string) => {
    if (offset <= 0 || offset + 2 > tiff.length) return;
    const count = v.getUint16(offset, little);
    for (let i = 0; i < count; i++) {
      const at = offset + 2 + i * 12;
      if (at + 12 > tiff.length) return;
      const tag = v.getUint16(at, little);
      const type = v.getUint16(at + 2, little);
      const n = v.getUint32(at + 4, little);
      const size = (SIZE[type] ?? 0) * n;
      if (size === 0 || size > tiff.length) continue;
      const data = size <= 4 ? at + 8 : v.getUint32(at + 8, little);
      if (data + size > tiff.length) continue;
      const key = `${name}:${tag.toString(16)}`;
      if (type === 2 || type === 7) {
        tags.set(key, ascii(tiff, data, size).replace(/\0[\s\S]*$/, "").trim());
        continue;
      }
      const numbers: number[] = [];
      for (let k = 0; k < Math.min(n, 64); k++) {
        if (type === 1) numbers.push(v.getUint8(data + k));
        else if (type === 3) numbers.push(v.getUint16(data + k * 2, little));
        else if (type === 4) numbers.push(v.getUint32(data + k * 4, little));
        else if (type === 9) numbers.push(v.getInt32(data + k * 4, little));
        else {
          const read = type === 10 ? v.getInt32.bind(v) : v.getUint32.bind(v);
          const bottom = read(data + k * 8 + 4, little);
          numbers.push(bottom === 0 ? 0 : read(data + k * 8, little) / bottom);
        }
      }
      tags.set(key, numbers);
    }
  };

  readIfd(v.getUint32(4, little), "0");
  const sub = (key: string) => {
    const value = tags.get(key);
    return Array.isArray(value) ? value[0] : 0;
  };
  readIfd(sub("0:8769"), "exif");
  readIfd(sub("0:8825"), "gps");
  return tags;
}

/** The TIFF body of the EXIF block, wherever the format keeps it. */
function exifBody(b: Uint8Array): Uint8Array | null {
  const trim = (data: Uint8Array) => (ascii(data, 0, 6) === EXIF_HEAD ? data.subarray(6) : data);
  switch (photoKind(b)) {
    case "jpeg": {
      const found = jpegSegments(b).segments.find(
        (s) => s.marker === 0xe1 && ascii(b, s.start + 4, 6) === EXIF_HEAD,
      );
      return found ? b.subarray(found.start + 10, found.end) : null;
    }
    case "png": {
      const found = pngChunks(b).find((c) => c.type === "eXIf");
      return found ? trim(b.subarray(found.dataStart, found.dataEnd)) : null;
    }
    case "webp": {
      const found = webpChunks(b).find((c) => c.type === "EXIF");
      return found ? trim(b.subarray(found.dataStart, found.dataEnd)) : null;
    }
    default:
      return null;
  }
}

/** EXIF orientation, 1 to 8; 1 is upright. */
export function orientationOf(b: Uint8Array): number {
  const body = exifBody(b);
  const value = body ? readExif(body).get("0:112") : undefined;
  const turn = Array.isArray(value) ? value[0] : 1;
  return turn >= 1 && turn <= 8 ? turn : 1;
}

/** An EXIF block that holds the orientation and nothing else, so a cleaned photo is not shown sideways. */
function orientationTiff(orientation: number): Uint8Array {
  const out = new Uint8Array(26);
  const v = view(out);
  out.set([0x4d, 0x4d, 0x00, 0x2a]);
  v.setUint32(4, 8);
  v.setUint16(8, 1);
  v.setUint16(10, 0x0112);
  v.setUint16(12, 3);
  v.setUint32(14, 1);
  v.setUint16(18, orientation);
  return out;
}

function degrees(value: ExifValue | undefined, ref: ExifValue | undefined): number | null {
  if (!Array.isArray(value) || value.length < 3) return null;
  const size = value[0] + value[1] / 60 + value[2] / 3600;
  return ref === "S" || ref === "W" ? -size : size;
}

const TEXT_TAGS: [string, string, boolean][] = [
  ["exif:9003", "Taken", true],
  ["0:132", "Edited", true],
  ["0:13b", "Artist", true],
  ["0:8298", "Copyright", true],
  ["exif:a430", "Camera owner", true],
  ["exif:a431", "Camera serial number", true],
  ["exif:a435", "Lens serial number", true],
  ["0:10e", "Description", true],
  ["exif:a434", "Lens", false],
  ["0:131", "Software", false],
  ["0:13c", "Made on", true],
];

/** What anyone who gets this file could read out of it. */
export function readPhotoMetadata(bytes: Uint8Array): PhotoFinding[] {
  const found: PhotoFinding[] = [];
  const add = (label: string, value: string, sensitive: boolean) => {
    if (value) found.push({ label, value, sensitive });
  };
  const body = exifBody(bytes);
  if (body) {
    const tags = readExif(body);
    const lat = degrees(tags.get("gps:2"), tags.get("gps:1"));
    const lon = degrees(tags.get("gps:4"), tags.get("gps:3"));
    if (lat !== null && lon !== null) add("Location", `${lat.toFixed(5)}, ${lon.toFixed(5)}`, true);
    for (const [key, label, sensitive] of TEXT_TAGS) {
      const value = tags.get(key);
      if (typeof value === "string") add(label, value, sensitive);
    }
    const make = tags.get("0:10f");
    const model = tags.get("0:110");
    if (typeof model === "string" && model) {
      const maker = typeof make === "string" && !model.startsWith(make) ? `${make} ` : "";
      add("Camera", `${maker}${model}`, false);
    } else if (typeof make === "string") add("Camera", make, false);
  }
  const extras = new Set<string>();
  const kind = photoKind(bytes);
  if (kind === "jpeg") {
    const { segments, eoi } = jpegSegments(bytes);
    for (const s of segments) {
      const head = ascii(bytes, s.start + 4, 32);
      if (s.marker === 0xe1 && head.startsWith("http://ns.adobe.com/")) extras.add("Editing history (XMP)");
      if (s.marker === 0xed) extras.add("Caption and credits (IPTC)");
      if (s.marker === 0xfe) extras.add("Comment");
      if (s.marker === 0xeb) extras.add("Content credentials (C2PA)");
    }
    if (bytes.length - eoi > 16) extras.add("Extra data after the picture");
  } else if (kind === "png") {
    for (const c of pngChunks(bytes)) {
      if (c.type === "tEXt" || c.type === "zTXt" || c.type === "iTXt") {
        const key = ascii(bytes, c.dataStart, 79).split("\0")[0];
        extras.add(key === "XML:com.adobe.xmp" ? "Editing history (XMP)" : `Text: ${key}`);
      }
      if (c.type === "tIME") extras.add("Last change time");
      if (c.type === "caBX") extras.add("Content credentials (C2PA)");
    }
  } else if (kind === "webp") {
    if (webpChunks(bytes).some((c) => c.type === "XMP ")) extras.add("Editing history (XMP)");
  }
  for (const label of extras) add("Also inside", label, label.startsWith("Text") || label === "Comment");
  // Rather than claim a photo is clean when it holds something we have no name for.
  if (found.length === 0 && (cleanPhoto(bytes)?.removed ?? 0) > 0) {
    add("Also inside", "Other hidden details", true);
  }
  return found.sort((a, b) => Number(b.sensitive) - Number(a.sensitive));
}

/* ---------- cleaning ---------- */

/** PNG chunks that change how the picture looks. Everything else goes. */
const PNG_KEEP = new Set([
  "IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "sBIT",
  "pHYs", "bKGD", "cICP", "mDCV", "cLLI", "acTL", "fcTL", "fdAT",
]);

const WEBP_KEEP = new Set(["VP8 ", "VP8L", "VP8X", "ALPH", "ICCP", "ANIM", "ANMF"]);

const WEBP_FRAME_KEEP = new Set(["ALPH", "VP8 ", "VP8L"]);

function crc32(b: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < b.length; i++) {
    crc ^= b[i];
    for (let k = 0; k < 8; k++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function cleanJpeg(b: Uint8Array): Uint8Array {
  const { segments, eoi } = jpegSegments(b);
  const orientation = orientationOf(b);
  const parts: Uint8Array[] = [b.subarray(0, 2)];
  const body: Uint8Array[] = [];
  let sawEnd = false;
  for (const s of segments) {
    const { marker } = s;
    const isApp = marker >= 0xe0 && marker <= 0xef;
    const keep =
      marker !== 0xfe &&
      (!isApp ||
        (marker === 0xe0 && ascii(b, s.start + 4, 4) === "JFIF") ||
        // The colour profile and Adobe's colour transform change how the picture looks.
        (marker === 0xe2 && ascii(b, s.start + 4, 11) === "ICC_PROFILE") ||
        (marker === 0xee && ascii(b, s.start + 4, 5) === "Adobe"));
    if (!keep) continue;
    if (marker === 0xe0) {
      // The first 18 bytes are the header; what follows is a thumbnail, perhaps from before a crop.
      const jfif = b.slice(s.start, Math.min(s.end, s.start + 18));
      view(jfif).setUint16(2, jfif.length - 2);
      if (jfif.length === 18) jfif.set([0, 0], 16);
      parts.push(jfif);
    } else body.push(b.subarray(s.start, s.end));
    if (marker === 0xda) sawEnd = true;
  }
  if (!sawEnd) throw new Error("This JPEG has no picture in it.");
  if (orientation !== 1) {
    const tiff = orientationTiff(orientation);
    const head = new Uint8Array(10);
    head.set([0xff, 0xe1]);
    view(head).setUint16(2, 8 + tiff.length);
    for (let i = 0; i < 6; i++) head[4 + i] = EXIF_HEAD.charCodeAt(i);
    parts.push(head, tiff);
  }
  const closed = b[eoi - 2] === 0xff && b[eoi - 1] === 0xd9;
  return concat([...parts, ...body, ...(closed ? [b.subarray(eoi - 2, eoi)] : [])]);
}

function cleanPng(b: Uint8Array): Uint8Array {
  const orientation = orientationOf(b);
  const parts: Uint8Array[] = [b.subarray(0, 8)];
  for (const c of pngChunks(b)) {
    if (!PNG_KEEP.has(c.type)) continue;
    parts.push(b.subarray(c.start, c.end));
    if (c.type === "IHDR" && orientation !== 1) {
      const tiff = orientationTiff(orientation);
      const chunk = new Uint8Array(12 + tiff.length);
      view(chunk).setUint32(0, tiff.length);
      chunk.set([0x65, 0x58, 0x49, 0x66], 4);
      chunk.set(tiff, 8);
      view(chunk).setUint32(8 + tiff.length, crc32(chunk.subarray(4, 8 + tiff.length)));
      parts.push(chunk);
    }
  }
  return concat(parts);
}

function cleanWebp(b: Uint8Array): Uint8Array {
  const orientation = orientationOf(b);
  const parts: Uint8Array[] = [b.slice(0, 12)];
  for (const c of webpChunks(b)) {
    if (!WEBP_KEEP.has(c.type)) continue;
    if (c.type === "ANMF") {
      // A frame is 16 bytes of placement, then chunks of its own.
      const inner = webpChunks(b, c.dataStart + 16, c.dataEnd).filter((k) => WEBP_FRAME_KEEP.has(k.type));
      const frame = concat([b.slice(c.start, c.dataStart + 16), ...inner.map((k) => b.subarray(k.start, k.end))]);
      view(frame).setUint32(4, frame.length - 8, true);
      parts.push(frame);
      continue;
    }
    const copy = b.slice(c.start, c.end);
    if (c.type === "VP8X") {
      // Bit 2 announces XMP, bit 3 EXIF.
      copy[8] = (copy[8] & ~0x0c) | (orientation !== 1 ? 0x08 : 0);
    }
    parts.push(copy);
  }
  if (orientation !== 1) {
    const tiff = orientationTiff(orientation);
    const chunk = new Uint8Array(8 + tiff.length);
    chunk.set([0x45, 0x58, 0x49, 0x46]);
    view(chunk).setUint32(4, tiff.length, true);
    chunk.set(tiff, 8);
    parts.push(chunk);
  }
  const out = concat(parts);
  view(out).setUint32(4, out.length - 8, true);
  return out;
}

/** Null when the format has no lossless path here and must be redrawn instead. */
export function cleanPhoto(bytes: Uint8Array): CleanResult | null {
  const kind = photoKind(bytes);
  if (kind === "other") return null;
  const out = kind === "jpeg" ? cleanJpeg(bytes) : kind === "png" ? cleanPng(bytes) : cleanWebp(bytes);
  return { bytes: out, removed: Math.max(0, bytes.length - out.length) };
}
