/** Runners for the smaller PDF tools: delete pages, booklet, margins, change password, attachments, inspect. */
import { PDFDocument } from "@cantoo/pdf-lib";

import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";
import { copyPagesOnly } from "@/lib/page-tools/copy-pages";
import { encryptionFor } from "@/lib/protect";
import { stripPdfMetadata } from "@/lib/pdf-meta";
import { pdfBlob } from "@/lib/processors";
import { formatPageList, parsePageRange, resolvePageRange, type ToolOptions } from "@/lib/tool-options";
import { WrongPasswordError, probeLock, unlockPdfBytes } from "@/lib/unlock";

type ProgressFn = (ratio: number) => void;

const stem = (name: string) => name.replace(/\.[^.]+$/, "");
const bytesOf = async (item: FileItem) => new Uint8Array(await item.file.arrayBuffer());

function result(item: FileItem, name: string, blob: Blob, note?: string): ResultItem {
  return { id: crypto.randomUUID(), name, size: blob.size, blob, originalSize: item.size, note };
}

/** Opens restricted PDFs as their reader would; says so plainly when a password is needed. */
async function openPdf(item: FileItem): Promise<PDFDocument> {
  const bytes = await bytesOf(item);
  const lock = await probeLock(bytes);
  if (lock === "password") throw new Error(`${item.name} has a password. Unlock it first, then come back.`);
  return PDFDocument.load(lock === "restricted" ? await unlockPdfBytes(bytes, "") : bytes);
}

export async function processDeletePages(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  if (options.kind !== "delete-pages") throw new Error("Pick the pages to delete.");
  const item = files[0];
  if (!item) throw new Error("Choose a PDF first.");
  const source = await openPdf(item);
  const count = source.getPageCount();
  const drop = new Set(parsePageRange(options.range, count));
  if (drop.size === 0) throw new Error("Pick the pages to delete, like 2, 5-7.");
  if (drop.size === count) throw new Error("That would delete every page.");
  // Into a new file, because removing a page from the old one leaves its contents behind.
  const out = await PDFDocument.create();
  const keep = source.getPageIndices().filter((i) => !drop.has(i));
  for (const page of await copyPagesOnly(out, source, keep)) out.addPage(page);
  onProgress(0.8);
  const blob = pdfBlob(await out.save({ useObjectStreams: true }));
  onProgress(1);
  return [
    result(item, `${stem(item.name)}-trimmed.pdf`, blob, `Deleted page${drop.size === 1 ? "" : "s"} ${formatPageList([...drop].sort((a, b) => a - b))}. ${keep.length} of ${count} pages left.`),
  ];
}

export async function processBooklet(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  if (options.kind !== "booklet") throw new Error("Booklet is missing its settings.");
  const { buildBooklet } = await import("@/lib/page-tools/booklet");
  const item = files[0];
  if (!item) throw new Error("Choose a PDF first.");
  const out = await buildBooklet(await openPdf(item), options, onProgress);
  stripPdfMetadata(out);
  const sides = out.getPageCount();
  return [
    result(
      item,
      `${stem(item.name)}-booklet.pdf`,
      pdfBlob(await out.save({ useObjectStreams: true })),
      `${sides / 2} sheet${sides === 2 ? "" : "s"} of paper. Print on both sides, flip on the short edge, stack and fold.`,
    ),
  ];
}

export async function processMargins(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  if (options.kind !== "margins") throw new Error("Margins is missing its settings.");
  const { addMargins } = await import("@/lib/page-tools/margins");
  const results: ResultItem[] = [];
  const bases = batchBaseNames(files.map((f) => f.name));
  for (const [i, item] of files.entries()) {
    const doc = await openPdf(item);
    addMargins(doc, options, resolvePageRange(options.range, doc.getPageCount()));
    results.push(result(item, `${bases[i]}-margins.pdf`, pdfBlob(await doc.save({ useObjectStreams: true }))));
    onProgress(results.length / files.length);
  }
  return results;
}

export async function processChangePassword(files: FileItem[], onProgress: ProgressFn, options: ToolOptions) {
  if (options.kind !== "change-password") throw new Error("Type both passwords.");
  const item = files[0];
  if (!item) throw new Error("Choose a PDF first.");
  let open: Uint8Array;
  try {
    open = await unlockPdfBytes(await bytesOf(item), options.currentPassword);
  } catch (error) {
    if (error instanceof WrongPasswordError) {
      throw new Error(
        options.currentPassword
          ? "The current password is wrong. Check it and try again."
          : "This PDF has a password. Type the current one first.",
      );
    }
    throw error;
  }
  onProgress(0.5);
  const doc = await PDFDocument.load(open, { updateMetadata: false });
  doc.encrypt(
    encryptionFor({
      password: options.password,
      ownerPassword: "",
      allowPrint: true,
      allowCopy: true,
      allowEdit: true,
      allowAnnotate: true,
    }),
  );
  const blob = pdfBlob(await doc.save());
  onProgress(1);
  return [result(item, `${stem(item.name)}-new-password.pdf`, blob, "The old password no longer opens this copy. Your original file is unchanged.")];
}

export async function processExtractAttachments(files: FileItem[], onProgress: ProgressFn) {
  const { readAttachments } = await import("@/lib/pdf-attachments");
  const { typeOf } = await import("@/lib/file-tools/process");
  const item = files[0];
  if (!item) throw new Error("Choose a PDF first.");
  let found;
  try {
    found = await readAttachments(await bytesOf(item));
  } catch (error) {
    if ((error as { name?: string }).name === "PasswordException") {
      throw new Error(`${item.name} has a password. Unlock it first, then come back.`);
    }
    throw error;
  }
  if (found.length === 0) throw new Error("This PDF has no files attached to it.");
  onProgress(1);
  return found.map((file) =>
    result(item, file.name, new Blob([file.data as BlobPart], { type: typeOf(file.name) })),
  );
}

export async function processInspectPdf(files: FileItem[], onProgress: ProgressFn) {
  const { pdfInfoReport, readPdfInfo } = await import("@/lib/pdf-info");
  const results: ResultItem[] = [];
  const bases = batchBaseNames(files.map((f) => f.name));
  for (const [i, item] of files.entries()) {
    let report: string;
    try {
      report = pdfInfoReport(item.name, await readPdfInfo(await bytesOf(item)));
    } catch (error) {
      if (error instanceof WrongPasswordError) {
        throw new Error(`${item.name} has a password. Unlock it first, then come back.`);
      }
      throw error;
    }
    const blob = new Blob([report], { type: "text/plain" });
    results.push({ ...result(item, `${bases[i]}-report.txt`, blob), previewText: report });
    onProgress(results.length / files.length);
  }
  return results;
}
