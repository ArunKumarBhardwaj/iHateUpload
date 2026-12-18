import { describe, expect, test } from "bun:test";
import { adjustPhoto, photoCrop, frameLayout } from "./studio";
import { IMAGE_DEFAULTS } from "./settings";

import { gifWriter, lzw, quantise } from "./gif";
import { buildIco } from "./ico";
import { placeInFrame, planJoin, planTiles } from "./layout";
import { cleanPhoto, photoKind, readPhotoMetadata } from "./photo-metadata";
import { cutColour, edgeColour, mosaicGrid, visibleBox, type Raster } from "./pixels";

const bytes = (...parts: (number[] | string)[]) =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));
const be16 = (n: number) => [n >> 8, n & 255];
const be32 = (n: number) => [(n >>> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255];
const latin = (b: Uint8Array) => new TextDecoder("latin1").decode(b);

/** A little-endian EXIF body: camera, owner, date, orientation and a spot in Delhi. */
function exif(orientation = 6): Uint8Array {
  const out = new Uint8Array(512);
  const v = new DataView(out.buffer);
  let heap = 200;
  out.set(bytes("II", [42, 0]));
  v.setUint32(4, 8, true);
  const ifd = (at: number, rows: [number, number, number | string | number[]][]) => {
    v.setUint16(at, rows.length, true);
    rows.forEach(([tag, type, value], i) => {
      const e = at + 2 + i * 12;
      v.setUint16(e, tag, true);
      v.setUint16(e + 2, type, true);
      if (typeof value === "string") {
        const text = bytes(`${value}\0`);
        v.setUint32(e + 4, text.length, true);
        if (text.length <= 4) out.set(text, e + 8);
        else {
          v.setUint32(e + 8, heap, true);
          out.set(text, heap);
          heap += text.length + (text.length % 2);
        }
      } else if (Array.isArray(value)) {
        v.setUint32(e + 4, value.length, true);
        v.setUint32(e + 8, heap, true);
        for (const n of value) {
          v.setUint32(heap, Math.round(n * 100), true);
          v.setUint32(heap + 4, 100, true);
          heap += 8;
        }
      } else {
        v.setUint32(e + 4, 1, true);
        if (type === 3) v.setUint16(e + 8, value, true);
        else v.setUint32(e + 8, value, true);
      }
    });
  };
  ifd(8, [
    [0x010f, 2, "Acme"],
    [0x0110, 2, "Pocket 9"],
    [0x0112, 3, orientation],
    [0x013b, 2, "Test Person"],
    [0x8769, 4, 90],
    [0x8825, 4, 120],
  ]);
  ifd(90, [[0x9003, 2, "2026:12:01 10:00:00"]]);
  ifd(120, [
    [1, 2, "N"],
    [2, 5, [28, 36, 50]],
    [3, 2, "E"],
    [4, 5, [77, 12, 32]],
  ]);
  return out.subarray(0, heap);
}

const seg = (marker: number, data: Uint8Array) => bytes([0xff, marker], be16(data.length + 2), [...data]);
const SCAN = bytes([0xff, 0xda, 0, 4, 1, 1], [0x12, 0xff, 0x00, 0x34, 0xff, 0xd0, 0x56]);

function jpeg(orientation = 6) {
  return bytes(
    [0xff, 0xd8],
    [...seg(0xe0, bytes("JFIF\0", [1, 1, 0, 0, 1, 0, 1, 0, 0]))],
    [...seg(0xe1, bytes("Exif\0\0", [...exif(orientation)]))],
    [...seg(0xe1, bytes("http://ns.adobe.com/xap/1.0/\0<x>secret-xmp</x>"))],
    [...seg(0xe2, bytes("ICC_PROFILE\0", [1, 1], "profile-data"))],
    [...seg(0xed, bytes("Photoshop 3.0\0secret-iptc"))],
    [...seg(0xee, bytes("Adobe", [0, 100, 0, 0, 0, 0, 1]))],
    [...seg(0xfe, bytes("secret comment"))],
    [...seg(0xdb, bytes([0, 1, 2, 3]))],
    [...SCAN],
    [0xff, 0xd9],
    "trailing motion photo secret",
  );
}

describe("photo metadata", () => {
  test("reads place, owner, time and camera, private facts first", () => {
    const found = readPhotoMetadata(jpeg());
    const get = (label: string) => found.find((f) => f.label === label)?.value;
    expect(get("Location")).toBe("28.61389, 77.20889");
    expect(get("Artist")).toBe("Test Person");
    expect(get("Taken")).toBe("2026:12:01 10:00:00");
    expect(get("Camera")).toBe("Acme Pocket 9");
    expect(found[0].sensitive).toBe(true);
  });

  test("a cleaned JPEG keeps the picture, colours and orientation and nothing else", () => {
    const { bytes: out, removed } = cleanPhoto(jpeg())!;
    const text = latin(out);
    for (const gone of ["secret", "Acme", "Test Person", "2026:12"]) expect(text).not.toContain(gone);
    for (const kept of ["JFIF", "ICC_PROFILE", "Adobe", latin(SCAN)]) expect(text).toContain(kept);
    expect(readPhotoMetadata(out)).toEqual([]);
    expect(out[out.length - 1]).toBe(0xd9);
    expect(removed).toBeGreaterThan(200);
    // Still rotated: the orientation tag is the one thing written back.
    expect(text).toContain("Exif");
    expect(latin(cleanPhoto(jpeg(1))!.bytes)).not.toContain("Exif");
    // Cleaning twice changes nothing.
    expect(cleanPhoto(out)!.bytes).toEqual(out);
  });

  test("PNG text, time and EXIF go; pixels and transparency stay", () => {
    const chunk = (type: string, data: Uint8Array) => bytes(be32(data.length), type, [...data], be32(0));
    const png = bytes(
      [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10],
      [...chunk("IHDR", new Uint8Array(13))],
      [...chunk("tRNS", bytes("alpha"))],
      [...chunk("eXIf", exif(1))],
      [...chunk("tEXt", bytes("Author\0secret"))],
      [...chunk("IDAT", bytes("pixels"))],
      [...chunk("IEND", new Uint8Array(0))],
      "after-the-end",
    );
    expect(readPhotoMetadata(png).some((f) => f.label === "Location")).toBe(true);
    const out = latin(cleanPhoto(png)!.bytes);
    for (const kept of ["IHDR", "tRNS", "pixels", "IEND"]) expect(out).toContain(kept);
    for (const gone of ["secret", "eXIf", "Acme", "after-the-end"]) expect(out).not.toContain(gone);
  });

  test("WebP drops EXIF and XMP, fixes its flags and its length", () => {
    const le32 = (n: number) => be32(n).reverse();
    const chunk = (type: string, data: Uint8Array) =>
      bytes(type, le32(data.length), [...data], data.length % 2 ? [0] : []);
    const body = bytes(
      "WEBP",
      [...chunk("VP8X", bytes([0x0c | 0x10, 0, 0, 0, 1, 0, 0, 1, 0, 0]))],
      [...chunk("VP8 ", bytes("odd"))],
      [...chunk("EXIF", exif(1))],
      [...chunk("XMP ", bytes("secret"))],
    );
    const out = cleanPhoto(bytes("RIFF", le32(body.length), [...body]))!.bytes;
    expect(photoKind(out)).toBe("webp");
    expect(latin(out)).not.toContain("secret");
    expect(latin(out)).not.toContain("EXIF");
    expect(out[20]).toBe(0x10);
    expect(new DataView(out.buffer).getUint32(4, true)).toBe(out.length - 8);
  });

  test("thumbnails and notes nested in other blocks go too", () => {
    const thumb = seg(0xe0, bytes("JFIF\0", [1, 1, 0, 0, 1, 0, 1, 1, 1], "old crop"));
    const photo = bytes([0xff, 0xd8], [...thumb], [...SCAN], [0xff, 0xd9]);
    expect(readPhotoMetadata(photo)).toHaveLength(1);
    const clean = cleanPhoto(photo)!.bytes;
    expect(latin(clean)).not.toContain("old crop");
    expect([...clean.subarray(2, 20)]).toEqual([0xff, 0xe0, 0, 16, ...bytes("JFIF\0"), 1, 1, 0, 0, 1, 0, 1, 0, 0]);

    const le32 = (n: number) => be32(n).reverse();
    const chunk = (type: string, data: Uint8Array) => bytes(type, le32(data.length), [...data], data.length % 2 ? [0] : []);
    const frame = bytes([...new Uint8Array(16)], [...chunk("VP8 ", bytes("pixels"))], [...chunk("NOTE", bytes("secret"))]);
    const body = bytes("WEBP", [...chunk("ANMF", frame)]);
    const webp = latin(cleanPhoto(bytes("RIFF", le32(body.length), [...body]))!.bytes);
    expect(webp).toContain("pixels");
    expect(webp).not.toContain("secret");
  });

  test("details without a name of their own are still reported", () => {
    const note = new Uint8Array(40);
    note.set(bytes("II", [42, 0, 8, 0, 0, 0, 1, 0, 0x9d, 0x9c, 1, 0, 4, 0, 0, 0], "home"));
    const photo = bytes([0xff, 0xd8], [...seg(0xe1, bytes("Exif\0\0", [...note]))], [...SCAN], [0xff, 0xd9]);
    expect(readPhotoMetadata(photo).map((f) => f.value)).toEqual(["Other hidden details"]);
  });

  test("files it cannot clean losslessly are left to the caller", () => {
    expect(cleanPhoto(bytes("not a photo at all"))).toBeNull();
    expect(() => cleanPhoto(bytes([0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1]))).toThrow();
  });
});

function raster(width: number, height: number, at: (x: number, y: number) => number[]): Raster {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) data.set(at(x, y), (y * width + x) * 4);
  return { width, height, data };
}
const alpha = (r: Raster, x: number, y: number) => r.data[(y * r.width + x) * 4 + 3];

describe("background removal", () => {
  // A dark ring on off-white paper, with paper showing through its middle.
  const ring = () =>
    raster(9, 9, (x, y) => {
      const d = Math.max(Math.abs(x - 4), Math.abs(y - 4));
      return d === 2 ? [20, 20, 20, 255] : [250, 249, 247, 255];
    });

  test("finds the paper colour from the edge", () => {
    expect(edgeColour(ring())).toEqual([250, 249, 247]);
  });

  test("everywhere clears the hole too; edges leaves it", () => {
    const all = ring();
    cutColour(all, [250, 249, 247], 15, "everywhere");
    expect([alpha(all, 0, 0), alpha(all, 4, 4), alpha(all, 2, 4)]).toEqual([0, 0, 255]);
    const outer = ring();
    cutColour(outer, [250, 249, 247], 15, "edges");
    expect([alpha(outer, 0, 0), alpha(outer, 4, 4), alpha(outer, 2, 4)]).toEqual([0, 255, 255]);
    expect(visibleBox(all)).toEqual({ x: 2, y: 2, width: 5, height: 5 });
  });

  test("edge pixels fade without keeping a pale halo", () => {
    const soft = raster(1, 1, () => [200, 200, 200, 255]);
    cutColour(soft, [255, 255, 255], 15, "everywhere");
    expect(soft.data[3]).toBeGreaterThan(0);
    expect(soft.data[3]).toBeLessThan(255);
    expect(soft.data[0]).toBeLessThan(200);
  });
});

test("hidden areas shrink to a handful of cells at any size", () => {
  expect(mosaicGrid(4000, 400)).toEqual({ cols: 24, rows: 4 });
  expect(mosaicGrid(3, 3)).toEqual({ cols: 3, rows: 3 });
});

describe("layouts", () => {
  const sizes = [
    { width: 400, height: 200 },
    { width: 200, height: 300 },
  ];
  test("a stack lines up on the narrowest picture", () => {
    const plan = planJoin(sizes, { direction: "vertical", columns: 2, gap: 10, match: true });
    expect([plan.width, plan.height]).toEqual([200, 100 + 10 + 300]);
    expect(plan.placed[1]).toEqual({ x: 0, y: 110, width: 200, height: 300 });
  });
  test("a row can keep every picture at its own size", () => {
    const plan = planJoin(sizes, { direction: "horizontal", columns: 2, gap: 0, match: false });
    expect([plan.width, plan.height]).toEqual([600, 300]);
    expect(plan.placed[0].y).toBe(50);
  });
  test("a grid leaves the last row short rather than stretching it", () => {
    const plan = planJoin([...sizes, sizes[0]], { direction: "grid", columns: 2, gap: 0, match: true });
    expect([plan.width, plan.height]).toEqual([800, 600]);
  });
  test("tiles cover every pixel once, even when the size does not divide", () => {
    const tiles = planTiles(100, 50, 3, 3);
    expect(tiles).toHaveLength(9);
    expect(tiles.reduce((sum, t) => sum + t.width * t.height, 0)).toBe(5000);
    expect(tiles.map((t) => t.width).slice(0, 3)).toEqual([33, 34, 33]);
  });
  test("fit shows everything, fill covers everything", () => {
    const frame = { width: 100, height: 100 };
    expect(placeInFrame(sizes[0], frame, "fit")).toEqual({ x: 0, y: 25, width: 100, height: 50 });
    expect(placeInFrame(sizes[0], frame, "fill")).toEqual({ x: -50, y: 0, width: 200, height: 100 });
  });
});

/** The reading side of LZW, written from the spec, to check the writer against. */
function unlzw(data: Uint8Array): number[] {
  const min = data[0];
  const stream: number[] = [];
  for (let at = 1; data[at]; at += data[at] + 1) stream.push(...data.subarray(at + 1, at + 1 + data[at]));
  const clear = 1 << min;
  let dict: number[][] = [];
  let width = min + 1;
  const reset = () => {
    dict = Array.from({ length: clear + 2 }, (_, i) => [i]);
    width = min + 1;
  };
  reset();
  const out: number[] = [];
  let prev: number[] | null = null;
  let bit = 0;
  for (;;) {
    let code = 0;
    for (let i = 0; i < width; i++, bit++) code |= ((stream[bit >> 3] >> (bit & 7)) & 1) << i;
    if (code === clear) {
      reset();
      prev = null;
      continue;
    }
    if (code === clear + 1) return out;
    const entry: number[] = dict[code] ?? [...prev!, prev![0]];
    for (const value of entry) out.push(value);
    if (prev && dict.length < 4096) dict.push([...prev, entry[0]]);
    prev = entry;
    if (dict.length === 1 << width && width < 12) width++;
  }
}

describe("GIF", () => {
  test("packed pixels read back exactly, past the point where the table fills", () => {
    let seed = 7;
    const noise = Uint8Array.from({ length: 60000 }, () => (seed = (seed * 16807) % 2147483647) & 255);
    expect(Uint8Array.from(unlzw(lzw(noise)))).toEqual(noise);
    const flat = new Uint8Array(5000).fill(3);
    expect(Uint8Array.from(unlzw(lzw(flat)))).toEqual(flat);
    expect(unlzw(lzw(Uint8Array.from([9])))).toEqual([9]);
  });

  test("few colours are kept exactly", () => {
    const frame = raster(4, 1, (x) => [[255, 0, 0, 255], [0, 0, 255, 255], [255, 255, 255, 255], [0, 0, 0, 255]][x]);
    const { palette, lookup } = quantise(frame);
    const red = lookup[(31 << 10) | 0];
    expect([...palette.subarray(red * 3, red * 3 + 3)]).toEqual([255, 0, 0]);
  });

  test("writes a looping file with the frame time asked for", async () => {
    const gif = gifWriter({ width: 2, height: 2, delayMs: 500, loop: true });
    gif.add(raster(2, 2, () => [255, 0, 0, 255]));
    gif.add(raster(2, 2, () => [0, 0, 255, 255]));
    const out = new Uint8Array(await gif.finish().arrayBuffer());
    const text = latin(out);
    expect(text.startsWith("GIF89a")).toBe(true);
    expect(text).toContain("NETSCAPE2.0");
    expect(text).toContain("\x21\xf9\x04\x04\x32\x00");
    expect(out[out.length - 1]).toBe(0x3b);
  });
});

test("an ICO lists each size with the right place and length", () => {
  const ico = buildIco([
    { size: 16, png: bytes("aaaa") },
    { size: 256, png: bytes("bb") },
  ]);
  const v = new DataView(ico.buffer);
  expect([v.getUint16(2, true), v.getUint16(4, true)]).toEqual([1, 2]);
  expect([ico[6], ico[22]]).toEqual([16, 0]);
  expect(latin(ico.subarray(v.getUint32(22 + 12, true)))).toBe("bb");
});

describe("photo edits", () => {
  test("center crops use the final orientation", () => {
    expect(photoCrop(800, 600, "square")).toEqual({ x: 100, y: 0, width: 600, height: 600 });
    expect(photoCrop(600, 800, "wide")).toEqual({ x: 0, y: 231, width: 600, height: 338 });
    expect(photoCrop(1, 1, "portrait").width).toBe(1);
  });

  test("neutral settings preserve RGBA and monochrome preserves transparency", () => {
    const pixels = new Uint8ClampedArray([220, 30, 80, 109]);
    const options = IMAGE_DEFAULTS["photo-editor"];
    adjustPhoto(pixels, options);
    expect([...pixels]).toEqual([220, 30, 80, 109]);
    adjustPhoto(pixels, { ...options, saturation: 0 });
    expect(pixels[0]).toBe(pixels[1]);
    expect(pixels[1]).toBe(pixels[2]);
    expect(pixels[3]).toBe(109);
  });

  test("frame dimensions include both margins and the optional browser bar", () => {
    const o = IMAGE_DEFAULTS["screenshot-studio"];
    expect(frameLayout(800, 500, { ...o, padding: 10, frame: "none" })).toMatchObject({ width: 900, height: 600, bar: 0 });
    expect(frameLayout(800, 500, { ...o, padding: 0, frame: "dark" })).toMatchObject({ width: 800, height: 540, bar: 40 });
  });
});

test("device bezels leave the entire screenshot visible", () => {
  for (const frame of ["phone", "laptop"] as const) {
    const layout = frameLayout(400, 800, { ...IMAGE_DEFAULTS["screenshot-studio"], padding: 0, frame });
    expect(layout.width).toBeGreaterThan(400);
    expect(layout.height).toBeGreaterThan(800);
    expect(layout.bar).toBe(0);
  }
});

test("shadow and highlight controls target opposite ends of the tonal range", () => {
  const pixels = new Uint8ClampedArray([30, 30, 30, 255, 230, 230, 230, 255]);
  adjustPhoto(pixels, { ...IMAGE_DEFAULTS["photo-editor"], shadows: 60, highlights: -60 });
  expect(pixels[0]).toBeGreaterThan(30);
  expect(pixels[4]).toBeLessThan(230);
});

test("vignette matches across strips and preserves alpha and the center", () => {
  const options = { ...IMAGE_DEFAULTS["photo-editor"], vignette: 100 };
  const pixels = new Uint8ClampedArray(36).fill(200);
  const lastRow = pixels.slice(24);
  adjustPhoto(pixels, options, { width: 3, height: 3, y: 0 });
  adjustPhoto(lastRow, options, { width: 3, height: 3, y: 2 });
  expect(lastRow).toEqual(pixels.slice(24));
  expect(pixels[0]).toBeLessThan(pixels[4]);
  expect(pixels[16]).toBe(200);
  expect(pixels[3]).toBe(200);
});

test("fade lifts blacks and softens whites without changing transparency", () => {
  const pixels = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 80]);
  adjustPhoto(pixels, { ...IMAGE_DEFAULTS["photo-editor"], fade: 100 });
  expect([...pixels]).toEqual([51, 51, 51, 255, 204, 204, 204, 80]);
});

test("export presets center the complete device without distorting the screenshot", () => {
  for (const frame of ["desktop", "tablet", "phone", "laptop"] as const) {
    const options = { ...IMAGE_DEFAULTS["screenshot-studio"], frame };
    for (const [w, h] of [[400, 900], [1600, 900]]) {
      const natural = frameLayout(w, h, options);
      for (const preset of ["ig-story", "yt-thumb"] as const) {
        const box = frameLayout(w, h, { ...options, preset });
        expect([box.width, box.height]).toEqual(preset === "ig-story" ? [1080, 1920] : [1280, 720]);
        expect(Math.min(box.x, box.y)).toBeCloseTo(0);
        expect(natural.width * box.scale + 2 * box.x).toBeCloseTo(box.width);
        expect(natural.height * box.scale + 2 * box.y).toBeCloseTo(box.height);
        expect(box.base > 0).toBe(frame === "desktop" || frame === "laptop");
      }
    }
  }
});
