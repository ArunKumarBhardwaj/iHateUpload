import type { ToolDefinition, ToolId } from "@/lib/tools";
import { ARCHIVE_DIR, PDFJS_DIR, SEVEN_ZIP_DIR, TESSDATA_DIR, TESSERACT_DIR, ZXING_DIR } from "@/lib/wasm-assets";

/**
 * Data files a tool fetches while it works. Code is found by reading the page (see saved-pages.ts);
 * these are fetched by name, so they are listed here.
 */
export type OfflineNeed = "pdf" | "compress" | "documents" | "form" | "ocr" | "barcode" | "archive" | "7z";

/** Put on tool pages as `<meta name="offline-needs">`; the service worker reads it there. */
export const NEEDS_META = "offline-needs";

const DOCUMENTS: ToolId[] = ["word-to-pdf", "excel-to-pdf", "pptx-to-pdf", "markdown-to-pdf", "csv-to-pdf", "html-to-pdf", "epub-to-pdf", "annotate-pdf", "create-pdf", "resume-builder"];

export function offlineNeeds(tool: Pick<ToolDefinition, "id" | "accept">): OfflineNeed[] {
  const needs: OfflineNeed[] = [];
  // Tools that make a PDF show it when they finish, and SVG to PDF checks its drawing with the viewer.
  if (tool.accept.includes(".pdf") || tool.id.endsWith("-to-pdf") || tool.id === "resume-builder") needs.push("pdf");
  if (tool.id === "compress-pdf") needs.push("compress");
  if (DOCUMENTS.includes(tool.id)) needs.push("documents");
  if (tool.id === "fill-pdf-form") needs.push("form");
  if (["ocr-pdf", "scan-to-pdf", "image-to-text", "image-to-excel"].includes(tool.id)) needs.push("ocr");
  if (tool.id === "read-barcode") needs.push("barcode");
  if (tool.id === "extract-rar") needs.push("archive");
  // Locked archives open with 7-Zip.
  if (tool.id === "extract-rar" || tool.id === "extract-zip") needs.push("7z");
  return needs;
}

const styles = (family: string) => ["Regular", "Bold", "Italic", "BoldItalic"].map((style) => `/fonts/${family}-${style}.ttf`);
const noto = (script: string) => `/fonts/Noto${script}-Regular.ttf`;

const FILES: Record<Exclude<OfflineNeed, "ocr">, string[]> = {
  // Not the 168 CMaps: only older Chinese, Japanese and Korean PDFs use them, one or two each.
  pdf: [
    "/pdf.worker.min.mjs",
    ...["openjpeg", "jbig2", "qcms_bg"].map((name) => `${PDFJS_DIR}/wasm/${name}.wasm`),
    ...["", "-Bold", "-Italic", "-BoldItalic"].map((s) => `${PDFJS_DIR}/standard_fonts/LiberationSans${s || "-Regular"}.ttf`),
    ...["Fixed", "FixedBold", "FixedItalic", "FixedBoldItalic", "Serif", "SerifBold", "SerifItalic", "SerifBoldItalic", "Symbol", "Dingbats"].map(
      (name) => `${PDFJS_DIR}/standard_fonts/Foxit${name}.pfb`,
    ),
    `${PDFJS_DIR}/iccs/CGATS001Compat-v2-micro.icc`,
  ],
  barcode: [`${ZXING_DIR}/zxing_reader.wasm`],
  // The worker is started by name, not imported, so the page does not lead to it.
  archive: [`${ARCHIVE_DIR}/worker-bundle.js`, `${ARCHIVE_DIR}/libarchive.wasm`],
  "7z": [`${SEVEN_ZIP_DIR}/7zz.es6.js`, `${SEVEN_ZIP_DIR}/7zz.wasm`],
  compress: ["harfbuzz-subset", "mozjpeg_dec", "mozjpeg_enc", "squoosh_resize_bg"].map((name) => `/codecs/${name}.wasm`),
  documents: [
    ...["LiberationSans", "Carlito", "Caladea", "DejaVuCurrency"].flatMap(styles),
    ...["NaskhArabic", "SansBengali", "SansDevanagari", "SansGujarati", "SansGurmukhi", "SansKannada", "SansMalayalam", "SansMeeteiMayek", "SansOlChiki", "SansOriya", "SansTamil", "SansTelugu"].map(noto),
    "/fonts/NotoSansDevanagari-Bold.ttf",
    "/fonts/harfbuzz-1.6.3.wasm",
  ],
  form: ["/fonts/LiberationSans-Regular.ttf"],
};

/** The same two checks tesseract.js makes (wasm-feature-detect) before it picks a core. */
const RELAXED_SIMD = [0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,15,1,13,0,65,1,253,15,65,2,253,15,253,128,2,11];
const SIMD = [0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,10,1,8,0,65,0,253,15,253,98,11];

export function tesseractCore(valid = (bytes: number[]) => WebAssembly.validate(new Uint8Array(bytes))): string {
  const name = valid(RELAXED_SIMD) ? "relaxedsimd-lstm" : valid(SIMD) ? "simd-lstm" : "lstm";
  return `${TESSERACT_DIR}/tesseract-core-${name}.wasm.js`;
}

/** The files behind a page's needs. OCR gets English; another language is kept once it has been used. */
export function needFiles(needs: string[]): string[] {
  const files = needs.flatMap((need) => {
    if (need === "ocr") return [`${TESSERACT_DIR}/worker.min.js`, tesseractCore(), `${TESSDATA_DIR}/eng.traineddata.gz`];
    return Object.hasOwn(FILES, need) ? FILES[need as keyof typeof FILES] : [];
  });
  return [...new Set(files)];
}
