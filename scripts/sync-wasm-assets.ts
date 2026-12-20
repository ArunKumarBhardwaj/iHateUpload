/**
 * Copies the WASM engines' runtime files out of node_modules into public/, at the
 * version-pinned paths in src/lib/wasm-assets.ts. Run by `prebuild`.
 *
 * - tesseract.js: the worker and the three LSTM-only cores (relaxed SIMD, SIMD, plain).
 * - @tesseract.js-data/*: the 4.0.0_best_int models, gzipped. Apache-2.0 (tessdata_best).
 * - zxing-wasm: the barcode reader's WASM. MIT.
 * - libarchive.js: the RAR/7z worker and its WASM, which it finds beside itself. MIT (libarchive: BSD).
 * - 7z-wasm: 7-Zip for locked archives, loaded by URL so it stays a separate, replaceable file.
 *   GNU LGPL 2.1 with the unRAR restriction; both licence files are copied beside it.
 * - pdfjs-dist: openjpeg.wasm, jbig2.wasm, qcms_bg.wasm and their JS fallbacks, the CMaps,
 *   the standard fonts and the ICC profile.
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import {
  ARCHIVE_DIR,
  LIBARCHIVE_VERSION,
  SEVEN_ZIP_DIR,
  SEVEN_ZIP_VERSION,
  PDFJS_VERSION,
  PDFJS_DIR,
  TESSDATA_DIR,
  TESSDATA_LANGUAGES,
  TESSDATA_VERSION,
  TESSERACT_DIR,
  TESSERACT_VERSION,
  ZXING_DIR,
  ZXING_VERSION,
} from "../src/lib/wasm-assets";

const root = fileURLToPath(new URL("..", import.meta.url));
const nm = (...parts: string[]) => join(root, "node_modules", ...parts);
const pub = (path: string) => join(root, "public", path);

function expectVersion(pkg: string, want: string) {
  const { version } = JSON.parse(readFileSync(nm(pkg, "package.json"), "utf8"));
  if (version !== want) {
    throw new Error(`${pkg} is ${version}; update src/lib/wasm-assets.ts to match.`);
  }
}

function copy(from: string, to: string) {
  if (!existsSync(from)) throw new Error(`missing ${from}`);
  cpSync(from, to, { recursive: true });
}

expectVersion("tesseract.js", TESSERACT_VERSION);
expectVersion("pdfjs-dist", PDFJS_VERSION);
expectVersion("zxing-wasm", ZXING_VERSION);
expectVersion("libarchive.js", LIBARCHIVE_VERSION);
expectVersion("7z-wasm", SEVEN_ZIP_VERSION);

for (const dir of ["tesseract", "tessdata", "pdfjs", "zxing", "libarchive", "7z-wasm"]) rmSync(pub(dir), { recursive: true, force: true });

const tess = pub(TESSERACT_DIR);
mkdirSync(tess, { recursive: true });
copy(nm("tesseract.js", "dist", "worker.min.js"), join(tess, "worker.min.js"));
copy(nm("tesseract.js", "LICENSE.md"), join(tess, "LICENSE_TESSERACT_JS"));
for (const core of ["relaxedsimd-lstm", "simd-lstm", "lstm"]) {
  const file = `tesseract-core-${core}.wasm.js`;
  copy(nm("tesseract.js-core", file), join(tess, file));
}
copy(nm("tesseract.js-core", "LICENSE"), join(tess, "LICENSE_TESSERACT_CORE"));

const data = pub(TESSDATA_DIR);
mkdirSync(data, { recursive: true });
for (const lang of TESSDATA_LANGUAGES) {
  const file = `${lang}.traineddata.gz`;
  copy(nm("@tesseract.js-data", lang, TESSDATA_VERSION, file), join(data, file));
}
writeFileSync(
  join(data, "LICENSE"),
  "These models are tesseract-ocr/tessdata_best (https://github.com/tesseract-ocr/tessdata_best),\n" +
    "converted to integers by tesseract.js and published as @tesseract.js-data/* on npm.\n" +
    "Licensed under the Apache License, Version 2.0: https://www.apache.org/licenses/LICENSE-2.0\n",
);

const pdfjs = pub(PDFJS_DIR);
mkdirSync(join(pdfjs, "wasm"), { recursive: true });
for (const file of [
  "openjpeg.wasm", "openjpeg_nowasm_fallback.js", "LICENSE_OPENJPEG", "LICENSE_PDFJS_OPENJPEG",
  "jbig2.wasm", "jbig2_nowasm_fallback.js", "LICENSE_JBIG2", "LICENSE_PDFJS_JBIG2",
  "qcms_bg.wasm", "LICENSE_QCMS", "LICENSE_PDFJS_QCMS",
]) {
  copy(nm("pdfjs-dist", "wasm", file), join(pdfjs, "wasm", file));
}
for (const dir of ["cmaps", "standard_fonts", "iccs"]) copy(nm("pdfjs-dist", dir), join(pdfjs, dir));

const zxing = pub(ZXING_DIR);
mkdirSync(zxing, { recursive: true });
copy(nm("zxing-wasm", "dist", "reader", "zxing_reader.wasm"), join(zxing, "zxing_reader.wasm"));
copy(nm("zxing-wasm", "LICENSE"), join(zxing, "LICENSE"));

const archive = pub(ARCHIVE_DIR);
mkdirSync(archive, { recursive: true });
for (const file of ["worker-bundle.js", "libarchive.wasm"]) copy(nm("libarchive.js", "dist", file), join(archive, file));
copy(nm("libarchive.js", "LICENSE"), join(archive, "LICENSE"));

const seven = pub(SEVEN_ZIP_DIR);
mkdirSync(seven, { recursive: true });
for (const file of ["7zz.es6.js", "7zz.wasm", "License.txt", "unRarLicense.txt"]) copy(nm("7z-wasm", file), join(seven, file));

console.log("synced WASM assets into public/");

const ai = pub("image-ai");
mkdirSync(ai, { recursive: true });
for (const file of ["ort.wasm.min.js", "ort-wasm-simd-threaded.mjs", "ort-wasm-simd-threaded.wasm"]) {
  copy(nm("onnxruntime-web", "dist", file), join(ai, file));
}
copy(nm("@tensorflow/tfjs/dist/tf.min.js"), join(ai, "tf.min.js"));
for (const scale of ["x2", "x4"]) copy(nm("@upscalerjs/esrgan-slim/models", scale), join(ai, scale));
copy(nm("@upscalerjs/esrgan-slim/LICENSE"), join(ai, "ESRGAN-LICENSE.txt"));
