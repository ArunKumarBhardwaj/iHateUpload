import { describe, expect, test } from "bun:test";
import { deflateSync } from "node:zlib";
import { PDFDocument, StandardFonts } from "@cantoo/pdf-lib";

import { createFileItems } from "./job";
import { isPdfBytes, paperFor } from "./merge-pictures";
import { processMergePdf } from "./processors";

const enc = new TextEncoder();

async function pdfOf(label: string, size: [number, number], pages = 1): Promise<File> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) doc.addPage(size).drawText(`${label} ${i + 1}`, { x: 40, y: 40, font, size: 12 });
  return new File([(await doc.save()) as BlobPart], `${label}.pdf`, { type: "application/pdf" });
}

/** A solid RGB PNG, built by hand so the test needs no canvas. */
function png(width: number, height: number, name: string): File {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (b: Uint8Array) => {
    let c = 0xffffffff;
    for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.length);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.length);
    out.set(enc.encode(type), 4);
    out.set(data, 8);
    view.setUint32(8 + data.length, crc(out.subarray(4, 8 + data.length)));
    return out;
  };
  const ihdr = new Uint8Array(13);
  new DataView(ihdr.buffer).setUint32(0, width);
  new DataView(ihdr.buffer).setUint32(4, height);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const rows = new Uint8Array((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) rows.set([200, 60, 40], y * (width * 3 + 1) + 1 + x * 3);
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(rows)), chunk("IEND", new Uint8Array())];
  return new File(parts as BlobPart[], name, { type: "image/png" });
}

const merge = (files: File[]) => processMergePdf(createFileItems(files), () => {});
const sizes = async (blob: Blob) =>
  (await PDFDocument.load(await blob.arrayBuffer())).getPages().map((p) => p.getSize()).map(({ width, height }) => [Math.round(width), Math.round(height)]);

describe("Merge PDF with pictures", () => {
  test("each picture becomes one page in list order, on the first PDF's paper, turned to fit", async () => {
    const [result] = await merge([await pdfOf("letter", [612, 792], 2), png(400, 300, "wide.png"), png(300, 400, "tall.png"), await pdfOf("a4", [595.28, 841.89])]);
    expect(await sizes(result.blob)).toEqual([[612, 792], [612, 792], [792, 612], [612, 792], [595, 842]]);
    expect(result.note).toBe("2 pictures were put on US Letter pages to match the PDFs.");
  });

  test("pictures alone still merge, on A4", async () => {
    const [result] = await merge([png(30, 40, "a.png"), png(30, 40, "b.png")]);
    expect(await sizes(result.blob)).toEqual([[595, 842], [595, 842]]);
    expect(result.note).toBe("2 pictures were put on A4 pages.");
  });

  test("only PDFs: same as before, no note", async () => {
    const [result] = await merge([await pdfOf("one", [595.28, 841.89]), await pdfOf("two", [612, 792])]);
    expect(await sizes(result.blob)).toEqual([[595, 842], [612, 792]]);
    expect(result.note).toBeUndefined();
  });

  test("a file that is neither is named in the error", async () => {
    const error = await merge([await pdfOf("one", [612, 792]), new File([enc.encode("hello")], "notes.txt")]).catch((e: Error) => e);
    expect((error as Error).message).toContain('"notes.txt" is not a PDF or a picture');
  });
});

test("a PDF is known by its header, even after junk, never by its name", () => {
  expect(isPdfBytes(enc.encode("%PDF-1.7\n"))).toBe(true);
  expect(isPdfBytes(enc.encode("\n\n   junk %PDF-1.4"))).toBe(true);
  expect(isPdfBytes(enc.encode("%PD"))).toBe(false);
  expect(isPdfBytes(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(false);
});

test("pictures get Letter next to Letter, A4 otherwise", () => {
  expect(paperFor({ width: 612, height: 792 })).toBe("letter");
  expect(paperFor({ width: 792, height: 612 })).toBe("letter");
  expect(paperFor({ width: 595.28, height: 841.89 })).toBe("a4");
  expect(paperFor({ width: 1000, height: 300 })).toBe("a4");
  expect(paperFor()).toBe("a4");
});
