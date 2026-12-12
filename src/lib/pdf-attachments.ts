import { loadPdfJs } from "@/lib/pdfjs";
import { safePath, uniqueName } from "@/lib/file-tools/zip";

/** Files packed inside a PDF: the attachment list and the paperclips on its pages. */
export async function readAttachments(bytes: Uint8Array): Promise<{ name: string; data: Uint8Array }[]> {
  const { getDocument } = await loadPdfJs();
  const doc = await getDocument({ data: bytes }).promise;
  const taken = new Set<string>();
  const out: { name: string; data: Uint8Array }[] = [];
  const add = (filename: string, content: Uint8Array | null | undefined) => {
    if (!content) return;
    const copy = content.slice();
    // A paperclip often points at a file the list already holds.
    if (out.some((f) => f.data.length === copy.length && f.data.every((b, i) => b === copy[i]))) return;
    out.push({ name: uniqueName(safePath(filename).split("/").pop() || "attachment", taken), data: copy });
  };
  try {
    const listed = await doc.getAttachments();
    if (listed) {
      for (const [id, file] of listed) {
        add(file.filename || id, file.content ?? (await doc.getAttachmentContent(id)));
      }
    }
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      for (const annot of await page.getAnnotations()) {
        if (annot.subtype !== "FileAttachment" || !annot.file) continue;
        add(
          annot.file.filename,
          annot.file.content ?? (annot.fileId ? await doc.getAttachmentContent(annot.fileId) : null),
        );
      }
      page.cleanup();
    }
  } finally {
    await doc.loadingTask.destroy();
  }
  return out;
}
