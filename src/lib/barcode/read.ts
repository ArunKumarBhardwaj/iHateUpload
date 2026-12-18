import { readBarcodes, type ReadResult } from "zxing-wasm/reader";

import { describe, meaningOf } from "@/lib/qr/read";

export type Code = { format: string; text: string };

/** zxing's format ids, as people know them. */
const NAMES: Record<string, string> = {
  EAN13: "EAN-13",
  EAN8: "EAN-8",
  UPCA: "UPC-A",
  UPCE: "UPC-E",
  Code128: "Code 128",
  Code39: "Code 39",
  Code93: "Code 93",
  Codabar: "Codabar",
  ITF: "ITF",
  DataBar: "GS1 DataBar",
  DataBarExpanded: "GS1 DataBar Expanded",
  DataBarLimited: "GS1 DataBar Limited",
  DXFilmEdge: "DX film edge",
  QRCode: "QR code",
  MicroQRCode: "Micro QR code",
  rMQRCode: "rMQR code",
  DataMatrix: "Data Matrix",
  Aztec: "Aztec",
  PDF417: "PDF417",
  MaxiCode: "MaxiCode",
};

/** An EAN-13 that starts with 0 is a UPC-A, which is how it is printed on the pack. */
export function codeOf(found: Pick<ReadResult, "format" | "text">): Code {
  if (found.format === "EAN13" && /^0\d{12}$/.test(found.text)) return { format: "UPC-A", text: found.text.slice(1) };
  return { format: NAMES[found.format] ?? found.format, text: found.text };
}

/** Every barcode and 2D code zxing finds in the picture, each once, in reading order. */
export async function readCodes(image: Blob | ImageData): Promise<Code[]> {
  const found = await readBarcodes(image, { formats: [], tryHarder: true, maxNumberOfSymbols: 32 });
  const seen = new Set<string>();
  return found
    .filter((b) => b.isValid)
    .map(codeOf)
    .filter((c) => {
      const key = `${c.format}|${c.text}`;
      return seen.has(key) ? false : (seen.add(key), true);
    });
}

/** ISBN-10 for a 978 book number; 979 numbers have no ISBN-10. */
export function isbn10(ean: string): string | null {
  if (!/^978\d{10}$/.test(ean)) return null;
  const body = ean.slice(3, 12);
  const sum = [...body].reduce((s, d, i) => s + Number(d) * (10 - i), 0);
  const check = (11 - (sum % 11)) % 11;
  return body + (check === 10 ? "X" : String(check));
}

function explain(code: Code): string[] {
  if (code.format === "EAN-13" && /^97[89]/.test(code.text)) {
    const ten = isbn10(code.text);
    return [`A book: ISBN ${code.text}${ten ? ` (ISBN-10 ${ten})` : ""}.`];
  }
  if (/^(EAN|UPC)/.test(code.format)) return ["A product number (GTIN). Search it to find the product."];
  if (/QR|Data Matrix|Aztec|PDF417|MaxiCode/.test(code.format)) return describe(meaningOf(code.text));
  return [];
}

export function barcodeReport(files: { name: string; codes: Code[] }[]): string {
  const blocks = files.map(({ name, codes }) => {
    if (codes.length === 0) {
      return `${name}\nNo barcode found. Try a sharper photo with the code straight, well lit and filling more of the picture.`;
    }
    const parts = codes.map((c, i) =>
      [`${codes.length > 1 ? `${i + 1}. ` : ""}${c.format}: ${c.text}`, ...explain(c)].join("\n"),
    );
    return [name, ...parts].join("\n\n");
  });
  return `${blocks.join("\n\n---\n\n")}\n`;
}
