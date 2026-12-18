import { PDFDocument, degrees } from "@cantoo/pdf-lib";
import { copyPagesOnly } from "./copy-pages";

export type StudioPage = { file: File; index: number; turn: number };

export async function studioPdf(pages: StudioPage[]) {
  if (!pages.length) throw Error("Choose at least one page.");
  const out = await PDFDocument.create();
  const sources = new Map<File, PDFDocument>();
  for (const { file, index, turn } of pages) {
    let doc = sources.get(file);
    if (!doc) {
      doc = await PDFDocument.load(await file.arrayBuffer());
      sources.set(file, doc);
    }
    const [page] = await copyPagesOnly(out, doc, [index]);
    page.setRotation(degrees((page.getRotation().angle + turn) % 360));
    out.addPage(page);
  }
  return out.save();
}
