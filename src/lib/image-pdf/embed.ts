/** Puts decoded pictures into a PDF without losing a pixel, in the smallest form that fits. */
import type { PDFDocument, PDFRef } from "@cantoo/pdf-lib";
import type { TiffPicture } from "@/lib/tiff/read";
import { encodeG4 } from "@/lib/tiff/ccitt";

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

type Pixels = Exclude<TiffPicture, { kind: "jpeg" }>;

/** Grey saved as colour becomes grey, and pure black and white becomes one bit a pixel. */
export function simplify(picture: Pixels, width: number): Pixels {
  let { kind, data } = picture;
  if (kind === "bits") return picture;
  if (kind === "rgb") {
    for (let i = 0; i < data.length; i += 3) {
      if (data[i] !== data[i + 1] || data[i] !== data[i + 2]) return picture;
    }
    const gray = new Uint8Array(data.length / 3);
    for (let i = 0; i < gray.length; i++) gray[i] = data[i * 3];
    [kind, data] = ["gray", gray];
  }
  for (const v of data) if (v !== 0 && v !== 255) return { kind: "gray", data };
  const stride = (width + 7) >> 3;
  const bits = new Uint8Array(stride * (data.length / width));
  for (let i = 0, y = 0; i < data.length; y += stride) {
    for (let x = 0; x < width; x++, i++) if (data[i] === 0) bits[y + (x >> 3)] |= 0x80 >> (x & 7);
  }
  return { kind: "bits", data: bits };
}

/** A list of the picture's colours plus one byte a pixel, if 256 are enough. */
function indexed(rgb: Uint8Array): { palette: Uint8Array; pixels: Uint8Array } | null {
  const slots = new Map<number, number>();
  const pixels = new Uint8Array(rgb.length / 3);
  let last = -1;
  let slot = 0;
  for (let i = 0, o = 0; i < rgb.length; i += 3, o++) {
    const colour = (rgb[i] << 16) | (rgb[i + 1] << 8) | rgb[i + 2];
    if (colour !== last) {
      last = colour;
      const known = slots.get(colour);
      if (known === undefined) {
        if (slots.size === 256) return null;
        slot = slots.size;
        slots.set(colour, slot);
      } else slot = known;
    }
    pixels[o] = slot;
  }
  const palette = new Uint8Array(slots.size * 3);
  for (const [colour, at] of slots) palette.set([colour >> 16, (colour >> 8) & 255, colour & 255], at * 3);
  return { palette, pixels };
}

/** PNG row filters: each row takes whichever leaves the smallest numbers. */
function filterRows(data: Uint8Array, stride: number, channels: number): Uint8Array {
  const rows = data.length / stride;
  const out = new Uint8Array((stride + 1) * rows);
  const zero = new Uint8Array(stride);
  const tries = [new Uint8Array(stride), new Uint8Array(stride), new Uint8Array(stride)];
  for (let y = 0; y < rows; y++) {
    const row = data.subarray(y * stride, (y + 1) * stride);
    const above = y ? data.subarray((y - 1) * stride, y * stride) : zero;
    const scores = [0, 0, 0];
    for (let i = 0; i < stride; i++) {
      const left = i >= channels ? row[i - channels] : 0;
      const corner = i >= channels ? above[i - channels] : 0;
      const up = above[i];
      const a = Math.abs(up - corner);
      const b = Math.abs(left - corner);
      const c = Math.abs(left + up - 2 * corner);
      const paeth = a <= b && a <= c ? left : b <= c ? up : corner;
      tries[0][i] = row[i] - left;
      tries[1][i] = row[i] - up;
      tries[2][i] = row[i] - paeth;
      for (let t = 0; t < 3; t++) {
        const v = tries[t][i];
        scores[t] += v < 128 ? v : 256 - v;
      }
    }
    const best = scores.indexOf(Math.min(...scores));
    out[y * (stride + 1)] = [1, 2, 4][best];
    out.set(tries[best], y * (stride + 1) + 1);
  }
  return out;
}

export async function embedPicture(pdf: PDFDocument, source: Pixels, width: number, height: number): Promise<PDFRef> {
  const picture = simplify(source, width);
  const base = { Type: "XObject", Subtype: "Image", Width: width, Height: height };
  const add = (bytes: Uint8Array, dict: Record<string, unknown>) =>
    pdf.context.register(pdf.context.stream(bytes, { ...base, ...dict } as Parameters<typeof pdf.context.stream>[1]));

  if (picture.kind === "bits") {
    const fax = encodeG4(picture.data, width, height);
    // Dotted photos grow under fax compression.
    const plain = await deflate(picture.data);
    return fax.length <= plain.length
      ? add(fax, {
          ColorSpace: "DeviceGray",
          BitsPerComponent: 1,
          Filter: "CCITTFaxDecode",
          DecodeParms: { K: -1, Columns: width, Rows: height },
        })
      : add(plain, { ColorSpace: "DeviceGray", BitsPerComponent: 1, Decode: [1, 0], Filter: "FlateDecode" });
  }

  const few = picture.kind === "rgb" ? indexed(picture.data) : null;
  if (few) {
    const palette = pdf.context.register(pdf.context.stream(few.palette));
    return add(await deflate(few.pixels), {
      ColorSpace: ["Indexed", "DeviceRGB", few.palette.length / 3 - 1, palette],
      BitsPerComponent: 8,
      Filter: "FlateDecode",
    });
  }
  const channels = picture.kind === "gray" ? 1 : 3;
  return add(await deflate(filterRows(picture.data, width * channels, channels)), {
    ColorSpace: channels === 1 ? "DeviceGray" : "DeviceRGB",
    BitsPerComponent: 8,
    Filter: "FlateDecode",
    DecodeParms: { Predictor: 15, Colors: channels, BitsPerComponent: 8, Columns: width },
  });
}
