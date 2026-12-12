import { PDFArray, PDFDict, PDFDocument, PDFName, PDFNull, PDFRef, type PDFObject, type PDFPage } from "@cantoo/pdf-lib";

const N = PDFName.of;

function annotRefs(page: PDFPage): PDFRef[] {
  const annots = page.node.lookupMaybe(N("Annots"), PDFArray);
  return annots ? annots.asArray().filter((a): a is PDFRef => a instanceof PDFRef) : [];
}

/**
 * Copies pages without bringing the rest of the document along. pdf-lib's own
 * copy follows every reference, so a contents link or a form field on a kept
 * page drags whole left-out pages, and what was typed on them, into the new
 * file where nobody sees them. Those objects are blanked for the copy and put
 * back, so `donor` can be used again.
 */
export async function copyPagesOnly(
  out: PDFDocument,
  donor: PDFDocument,
  indices: number[],
): Promise<PDFPage[]> {
  const { context } = donor;
  // Writes pending form changes now, so none land on an object while it is blanked.
  await donor.flush();
  const wanted = new Set(indices);
  const pages = donor.getPages();
  const kept = new Set<PDFRef>();
  for (const i of wanted) if (pages[i]) for (const ref of annotRefs(pages[i])) kept.add(ref);

  const hidden = new Map<PDFRef, PDFObject>();
  const hide = (ref: PDFRef) => {
    const value = context.lookup(ref);
    if (!value || hidden.has(ref)) return false;
    hidden.set(ref, value);
    return true;
  };
  pages.forEach((page, i) => {
    if (wanted.has(i)) return;
    hide(page.ref);
    for (const ref of annotRefs(page)) {
      if (kept.has(ref)) continue;
      let dict = context.lookup(ref);
      hide(ref);
      // A field shown only on left-out pages keeps its value one level up.
      while (dict instanceof PDFDict) {
        const parent = dict.get(N("Parent"));
        const above = parent && context.lookup(parent);
        if (!(parent instanceof PDFRef) || !(above instanceof PDFDict)) break;
        const kids = above.lookup(N("Kids"));
        if (!(kids instanceof PDFArray)) break;
        if (!kids.asArray().every((kid) => kid instanceof PDFRef && hidden.has(kid))) break;
        if (!hide(parent)) break;
        dict = above;
      }
    }
  });

  for (const ref of hidden.keys()) context.assign(ref, PDFNull);
  try {
    return await out.copyPages(donor, indices);
  } finally {
    for (const [ref, value] of hidden) context.assign(ref, value);
  }
}
