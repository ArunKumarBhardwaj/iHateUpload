/** Merge PDF takes pictures too: these decide what is a PDF and what paper a picture gets. */
import type { PageChoice } from "@/lib/image-pdf/layout";

/** A PDF may have junk before its header; readers look in the first 1024 bytes. */
export function isPdfBytes(head: Uint8Array): boolean {
  const end = Math.min(head.length, 1024) - 5;
  for (let i = 0; i <= end; i++) {
    if (head[i] === 0x25 && head[i + 1] === 0x50 && head[i + 2] === 0x44 && head[i + 3] === 0x46 && head[i + 4] === 0x2d) return true;
  }
  return false;
}

const near = (a: number, b: number) => Math.abs(a - b) < 3;

/**
 * Pictures go on the same paper as the PDFs beside them, so the merged file prints evenly:
 * US Letter when the first PDF page is Letter, A4 otherwise. A photo's own size would make
 * a page several feet tall next to A4 pages.
 */
export function paperFor(firstPdfPage?: { width: number; height: number }): Exclude<PageChoice, "fit"> {
  if (!firstPdfPage) return "a4";
  const { width, height } = firstPdfPage;
  return (near(width, 612) && near(height, 792)) || (near(width, 792) && near(height, 612)) ? "letter" : "a4";
}
