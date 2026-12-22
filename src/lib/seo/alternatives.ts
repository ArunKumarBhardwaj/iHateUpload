import { fitDescription, fitTitle } from "@/lib/seo/fit";
import type { FaqItem } from "@/lib/tool-faq";
import type { ToolId } from "@/lib/tools";

/**
 * "Alternative to" comparison content. Every row here must be backed by a row
 * in internal/scoreboard/vs-ihatepdf.md with the same verdict and date; update both together.
 */
export type Verdict = "better" | "equal" | "gap";

export type CompareRow = {
  /** URL segment under /alternatives/ihatepdf/ (only rows with a page). */
  slug?: string;
  tool?: ToolId;
  feature: string;
  ours: string;
  theirs: string;
  verdict: Verdict;
  /** What we measured or checked, in plain words. */
  evidence: string;
  checked: string;
};

export const RIVAL = {
  slug: "ihatepdf",
  name: "ihatepdf.cv",
  /** Shown on every comparison page. */
  summary:
    "ihatepdf.cv is the closest alternative to iHateUpload: it also processes files in your browser instead of uploading them. We compared the two tool by tool with synthetic test files. This page lists where we are ahead, where we are even, and where they are ahead.",
};

export const COMPARE_ROWS: CompareRow[] = [
  // Platform
  {
    feature: "Files processed in the browser",
    ours: "Yes, every tool except Ask, Translate and Summarize PDF, whose extracted text goes to Google Gemini",
    theirs: "Yes",
    verdict: "equal",
    evidence: "Network capture of a compress run on both sites: no file upload on either.",
    checked: "2026-10-12",
  },
  {
    feature: "Session recording on tool pages",
    ours: "None; page-view analytics only",
    theirs: "Microsoft Clarity session recorder active during a compress run",
    verdict: "better",
    evidence: "Browser storage capture during a compress run.",
    checked: "2026-10-12",
  },
  {
    feature: "PDF libraries",
    ours: "pdf.js 6.2 and maintained pdf-lib fork, bundled with the site",
    theirs: "pdf.js 3.11 and pdf-lib 1.17.1 loaded from public CDNs without integrity checks",
    verdict: "better",
    evidence: "Teardown of both sites' scripts.",
    checked: "2026-10-12",
  },
  {
    feature: "Page speed (Lighthouse, mobile)",
    ours: "Home 98, tool pages 85–100",
    theirs: "Home 93, Compress 81",
    verdict: "better",
    evidence: "Lighthouse 12 runs on both sites.",
    checked: "2026-10-13",
  },
  {
    feature: "Accessibility (Lighthouse)",
    ours: "100 on home and tool pages",
    theirs: "93–95",
    verdict: "better",
    evidence: "Lighthouse 12 runs on both sites.",
    checked: "2026-10-13",
  },
  {
    feature: "Works offline",
    ours: "Yes, every tool you open is saved with all it needs; only the AI tools need internet",
    theirs: "Yes, a service worker",
    verdict: "equal",
    evidence: "All 116 of our tools opened offline after one visit; their service worker read.",
    checked: "2026-12-13",
  },
  // Tools
  {
    slug: "compress-pdf",
    tool: "compress-pdf",
    feature: "Compress PDF",
    ours: "Images resampled to the size they are drawn (MozJPEG), quality guided by PSNR, text kept; target size 100 KB–5 MB",
    theirs: "Several codecs per image, font subsetting, JBIG2 for 1-bit scans; levels and target size",
    verdict: "better",
    evidence: "10.5 MB photo PDF at medium: ours 94.3 KB, theirs 95 KB, both keep text. A 12.6 MB synthetic 5-page scan: Light 391 KB vs 793 KB, Medium 101 KB vs 295 KB, smallest 48 KB with 98.1% OCR accuracy vs 75 KB with 34.5%; 2.4–2.9 s vs 19–30 s.",
    checked: "2026-10-17",
  },
  {
    slug: "pdf-to-word",
    tool: "pdf-to-word",
    feature: "PDF to Word",
    ours: "Editable mode with tables, lists, shapes, images, links, reviewers' comments and embedded fonts; exact-look mode with editable text boxes; CJK fonts; slide backgrounds kept",
    theirs: "Editable and Exact modes; also turns PDF comments into Word comments",
    verdict: "better",
    evidence: "Realistic test corpus, editable mode: structure 0.90 vs 0.80, visual 0.52 vs 0.34. Exact vs Exact: visual 0.80 vs 0.66. 120 pages in 0.42 s vs 0.78 s.",
    checked: "2026-10-17",
  },
  {
    slug: "pdf-to-excel",
    tool: "pdf-to-excel",
    feature: "PDF to Excel",
    ours: "Typed cells, merged headers, tables joined across pages, OCR for scans, editable preview grid, text sheet when no table is found",
    theirs: "Typed cells and an editable preview; nothing exported when no table is found",
    verdict: "better",
    evidence: "9 synthetic documents: cells 100% vs 98% correct, hardest scan 97% vs 83%, faster on every document.",
    checked: "2026-10-17",
  },
  {
    slug: "edit-pdf",
    tool: "edit-pdf",
    feature: "Edit PDF text",
    ours: "Old glyphs removed from the file when you edit a line; find and replace across all pages; OCR for scans",
    theirs: "Find and replace on the current page only; the old text stays in the file; no OCR",
    verdict: "better",
    evidence: "Synthetic invoice: after editing, the old string was gone from our output's text but still present in theirs; our replace-all reached page 2, theirs did not.",
    checked: "2026-10-19",
  },
  {
    slug: "redact-pdf",
    tool: "redact-pdf",
    feature: "Redact PDF",
    ours: "Manual boxes plus an automatic finder for 11 kinds of personal data, checksum-validated, with OCR for scans; pixels burned out",
    theirs: "Automatic finder for Indian IDs, email, bank and dates; no cards, phones, IBAN or SSN; no OCR",
    verdict: "better",
    evidence: "Head-to-head on synthetic documents with planted personal data.",
    checked: "2026-10-17",
  },
  {
    slug: "scan-to-pdf",
    tool: "scan-to-pdf",
    feature: "Scan to PDF",
    ours: "Corners found automatically with drag handles, perspective fix, filters, searchable OCR text layer on by default",
    theirs: "Corner crop, filters, OCR text layer in 20 languages",
    verdict: "better",
    evidence: "Two synthetic photos of a tilted page with default settings: ours found the corners and straightened the page, theirs did not crop; Document filter 246 KB vs 355 KB; our OCR text clean, theirs garbled.",
    checked: "2026-10-19",
  },
  {
    slug: "powerpoint-to-pdf",
    tool: "pptx-to-pdf",
    feature: "PowerPoint to PDF",
    ours: "One page per slide with masters, shapes, pictures, tables and bullets; text selectable",
    theirs: "Hi-Fi mode (text not selectable) or Vector mode",
    verdict: "better",
    evidence: "Synthetic 3-slide deck: ours 54 KB, all text selectable and all shapes drawn; their preview dropped the master title and bullets and showed the picture as a grey box.",
    checked: "2026-10-19",
  },
  {
    slug: "fill-pdf-form",
    tool: "fill-pdf-form",
    feature: "Fill PDF form",
    ours: "Controls drawn on the page itself: multi-line boxes, date pickers, multi-select lists; read-only, character limits and required fields respected; Polish, Greek and Cyrillic letters; keep editable or flatten",
    theirs: "A list of plain one-line boxes beside the page; read-only fields can be overwritten, required fields are not checked, list boxes take one pick, over-long or non-Latin values are dropped without a message",
    verdict: "better",
    evidence: "Same synthetic 10-field form on both: our output read back all 10 values in pdf-lib and pdf.js; theirs lost the PIN (6 digits typed into a 4-character field were dropped), the address line break and the second list pick, saved with the required name empty, and made no file for a Polish/Greek/Russian name.",
    checked: "2026-10-20",
  },
  {
    slug: "pdf-to-powerpoint",
    tool: "pdf-to-pptx",
    feature: "PDF to PowerPoint",
    ours: "Editable slides: text boxes with fonts, colours and bullets, real PowerPoint tables, pictures and vector shapes where they were; slide size matches the page or 16:9 / 4:3; page range; OCR for scans; or one picture per slide",
    theirs: "Fully Editable mode drops pictures, charts and tables; Smart Hybrid is a page picture with invisible text on top; slides always 16:9",
    verdict: "better",
    evidence: "Synthetic 4-slide deck (title, bullets with a picture, vector bar chart, table) opened in LibreOffice: ours kept all text, the picture, all 8 chart shapes and a real 5-row table; their editable output had no picture, no bars and the table flattened into lines; their hybrid was a JPEG per slide with text at 0% opacity.",
    checked: "2026-10-20",
  },
  {
    slug: "pdf-workflows",
    feature: "Workflows (chain steps) and batch",
    ours: "Chain up to 12 steps (merge, compress, protect, OCR, watermark, image tools and more) and run them on any number of PDFs or images; merge and split handled; per-file by per-step progress; one failing file does not stop the rest; download as ZIP; built-in presets; save in the browser; share as a link that never holds files or passwords",
    theirs: "Pipeline of 17 page operations with 7 presets, run on one PDF at a time",
    verdict: "better",
    evidence: "Their workflow page takes a single PDF (the file input is not multiple and accepts only application/pdf), so 20 PDFs or 20 images cannot be chained in one run, and it has no image-to-PDF step. Ours ran 20 synthetic PDFs through Merge, Compress, Protect in 3.9 s (60 pages, opens only with the password in pdf.js) and 20 JPGs through Images to PDF, Compress in 9.4 s (20 pages), with zero non-GET requests. Their page sent 11 POSTs to Microsoft Clarity during the visit.",
    checked: "2026-10-21",
  },
  {
    slug: "pdf-to-html",
    tool: "pdf-to-html",
    feature: "PDF to HTML",
    ours: "Three layouts: flowing semantic page (h1-h6 from heading detection, real lists, tables with spans and header rows, links, inline images), exact layout (one positioned page per PDF page: text, tables, pictures and shapes where they were, selectable), or page picture with an invisible text layer; one .html or a zip; OCR for scans; page range; escaped text, lang and dir set; live preview, Copy HTML",
    theirs: "Positioned and Semantic modes with themes, per-page export, include toggles and a live preview; no pictures in the output, no OCR; Semantic mode found no table and wrote the numbered list as bullets, and the extractor failed outright on 16 of 19 Chrome-made documents",
    verdict: "better",
    evidence: "Same synthetic files on both (internal/benchmarks/pdf-to-html): on 8 documents they could convert, text 0.99 vs 0.86 (their scan came out empty), headings 1.00 vs 0.89, tables 1.00 vs 0.00, exact visual 0.89 vs 0.63; on a 20-document realistic corpus theirs failed with a script error on 16 (Chrome-made PDFs) while ours converted all 20 with text 0.99, headings 0.87, tables 0.92 (exact layout) to 1.00 (flowing) and a scan read with OCR.",
    checked: "2026-10-21",
  },
  {
    slug: "repair-pdf",
    tool: "repair-pdf",
    feature: "Repair PDF",
    ours: "Three independent rebuilds (structural re-save, page salvage, pdf.js rebuild), each reopened and scored; the best is kept; plain-language report naming damaged pages; batches of files",
    theirs: "Five pdf-lib strategies with a detailed forensic panel",
    verdict: "better",
    evidence: "Nine synthetic damage types: equal on six; on a destroyed catalog ours recovered all 5 pages and theirs made no file; on a cut-off download ours returned the 3 surviving pages cleanly while theirs kept 5 pages, one blank and one that does not open; on a damaged cross-reference stream their output failed a strict parse and ours did not.",
    checked: "2026-10-20",
  },
  {
    slug: "split-pdf",
    tool: "split-pdf",
    feature: "Split PDF",
    ours: "By pages, ranges, in half, by size, by bookmarks and by text (regex, case, whole word), with a parts preview",
    theirs: "By bookmarks and by text (case, whole word)",
    verdict: "better",
    evidence: "Same parts on synthetic files; split by text on 300 pages 255 ms vs 1184 ms (on tiny files theirs was faster, ~60 ms vs ~150 ms).",
    checked: "2026-10-17",
  },
  {
    slug: "protect-pdf",
    tool: "protect-pdf",
    feature: "Protect PDF",
    ours: "AES-256 with permission choices (print, copy, edit, annotate), separate owner password, restrict-only mode",
    theirs: "AES-256, everything allowed, no permission choices",
    verdict: "better",
    evidence: "Ours checked on synthetic files; theirs from a feature check of their live tool.",
    checked: "2026-10-17",
  },
  {
    slug: "crop-pdf",
    tool: "crop-pdf",
    feature: "Crop PDF and page size",
    ours: "Per-page or all-pages crop with 8 drag handles, margins in mm or %; page size presets and custom, keeps orientation",
    theirs: "Per-page crop with 4 sliders, 6 paper sizes and custom; their A3 turned a landscape page portrait",
    verdict: "better",
    evidence: "Synthetic six-page PDF: our crop boxes exact on the chosen pages, others untouched; 52 ms vs 189 ms.",
    checked: "2026-10-19",
  },
  {
    slug: "flatten-pdf",
    tool: "flatten-pdf",
    feature: "Flatten PDF",
    ours: "Form flatten that keeps text, full raster flatten 96–400 DPI, strip annotations, forms, metadata, JavaScript or attachments without rasterising",
    theirs: "Standard flatten keeps metadata; strip options rasterise the page",
    verdict: "better",
    evidence: "Synthetic form: our form flatten 3.3 KB with text kept and no fields left.",
    checked: "2026-10-19",
  },
  {
    slug: "compare-pdfs",
    tool: "compare-pdfs",
    feature: "Compare PDFs",
    ours: "Exact line-by-line diff that flags changed lines",
    theirs: "Side-by-side synced viewers; an AI summary that downloads about 100 MB; no diff",
    verdict: "better",
    evidence: "Both run against the live sites on synthetic files.",
    checked: "2026-10-17",
  },
  {
    slug: "extract-text",
    tool: "extract-text",
    feature: "Extract text from PDF",
    ours: "Keeps line breaks and CJK spacing; OCR for scans and images; copy button and preview",
    theirs: "Collapses lines and adds spaces inside CJK text; OCR toggle",
    verdict: "better",
    evidence: "Ours checked on synthetic files; their line and CJK handling from a head-to-head check of their live tool.",
    checked: "2026-10-17",
  },
  {
    slug: "pdf-metadata",
    tool: "edit-metadata",
    feature: "PDF metadata",
    ours: "Edit every Info field, dates, custom keys and XMP kept in step; strip removes custom keys, dates and XMP",
    theirs: "Edit Info fields and dates; custom keys hidden; stale XMP left behind",
    verdict: "better",
    evidence: "Synthetic PDF with custom keys and XMP; outputs inspected.",
    checked: "2026-10-17",
  },
  {
    slug: "organize-pdf",
    tool: "organize-pdf",
    feature: "Organize and rotate pages",
    ours: "Drag and drop plus keyboard reorder, per-page rotate, duplicate, insert blank, delete; rotate tool with page range and mirror",
    theirs: "Drag and drop, rotate, delete; rotate tool without page range or mirror",
    verdict: "better",
    evidence: "Synthetic six-page PDF with mixed sizes and rotations; output order and rotation checked by render.",
    checked: "2026-10-19",
  },
  {
    slug: "bates-numbering",
    tool: "bates-numbering",
    feature: "Page numbers and Bates numbering",
    ours: "Bates with prefix, suffix, digits, positions, across files, page range, preview and a production log CSV",
    theirs: "Page numbers; Bates without page range",
    verdict: "better",
    evidence: "Same Bates output across 2 synthetic files; 358 ms vs 402 ms on 300 pages.",
    checked: "2026-10-17",
  },
  {
    tool: "alternate-mix",
    feature: "Alternate & mix pages",
    ours: "N pages per turn for each file, one-click duplex setup, stop-at-shortest or keep-the-rest, 2+ files, live order preview",
    theirs: "One page per turn, per-file reverse, longer file's rest always appended",
    verdict: "better",
    evidence: "Same duplex, unequal and 3-file outputs on synthetic files; only ours does N per turn and stop-at-shortest.",
    checked: "2026-10-21",
  },
  {
    tool: "pdf-to-zip",
    feature: "PDF to ZIP",
    ours: "Whole files byte for byte, or split into single pages or N-page parts, name pattern, folders, 4 compression levels",
    theirs: "Whole files only, per-file rename, 4 compression levels, one folder",
    verdict: "better",
    evidence: "Same three whole PDFs packed by both; only ours cuts them into pages (10 PDFs, right text on each).",
    checked: "2026-10-21",
  },
  // Even
  {
    tool: "merge-pdf",
    feature: "Merge PDF",
    ours: "Pages, order and links kept",
    theirs: "Same",
    verdict: "equal",
    evidence: "Same output on synthetic files; ours 0.10 s vs 0.20 s.",
    checked: "2026-10-17",
  },
  {
    tool: "pdf-to-jpg",
    feature: "PDF to JPG / PNG",
    ours: "72–600 DPI, quality choice, JPG or PNG, page ranges, ZIP",
    theirs: "Up to 600 DPI, quality slider, PNG toggle",
    verdict: "equal",
    evidence: "Same options compared.",
    checked: "2026-10-17",
  },
  {
    tool: "word-to-pdf",
    feature: "Word to PDF",
    ours: "Same look on the test file; faster (~0.07 s vs ~0.8 s)",
    theirs: "Same look; smaller files (108 KB vs 226 KB)",
    verdict: "equal",
    evidence: "Same synthetic .docx rendered side by side.",
    checked: "2026-10-17",
  },
  {
    tool: "ocr-pdf",
    feature: "OCR PDF",
    ours: "Tesseract 7, 11 languages, skips pages that already have text",
    theirs: "Tesseract 5, about 22 languages, auto-detect, page range",
    verdict: "equal",
    evidence: "42 of 42 words read by both on a synthetic scan.",
    checked: "2026-10-17",
  },
  {
    tool: "watermark-pdf",
    feature: "Watermark PDF",
    ours: "Opacity, size, angle, colour, tiling, page range, live preview",
    theirs: "Same, without page range",
    verdict: "equal",
    evidence: "Feature check on both sites.",
    checked: "2026-10-17",
  },
  {
    tool: "ask-pdf",
    feature: "Chat with PDF",
    ours: "Multi-turn, up to 10 PDFs; through our server without a key, or your own Gemini key straight from the browser",
    theirs: "Your own Gemini key, multi-turn, up to 10 PDFs",
    verdict: "equal",
    evidence: "Feature check; no live side-by-side.",
    checked: "2026-10-19",
  },
  // Their lead
  {
    feature: "Handwriting, GST invoice, LaTeX resume and PDF-to-audio tools",
    ours: "None of these",
    theirs: "One tool for each, plus a shared whiteboard",
    verdict: "gap",
    evidence: "Read from their sitemap.",
    checked: "2026-12-22",
  },
  {
    feature: "On-device AI (speech-to-text, text-to-speech, summaries)",
    ours: "None",
    theirs: "Whisper, Kokoro TTS and DistilBART in the browser",
    verdict: "gap",
    evidence: "Teardown of their scripts.",
    checked: "2026-10-12",
  },
  {
    feature: "Recent and starred tools",
    ours: "Yes, tool names only. We keep no list of your files, on purpose",
    theirs: "Yes, and recent files too, stored locally",
    verdict: "equal",
    evidence: "Browser storage read on both sites.",
    checked: "2026-12-13",
  },
  {
    feature: "Comments when converting PDF to Word",
    ours: "Yes, in both modes, with author, date and reply threads; highlights, underlines and strikeouts keep their look",
    theirs: "Yes, 7 annotation types",
    verdict: "equal",
    evidence: "Our Word file opened in LibreOffice with every comment in place; teardown of their converter.",
    checked: "2026-12-13",
  },
];

/** Tools only we have (their sitemap has none of these, checked on ONLY_OURS_CHECKED). */
export const ONLY_OURS_CHECKED = "2026-12-22";
export const ONLY_OURS: ToolId[] = [
  "video-to-mp3",
  "merge-video",
  "background-remover",
  "exam-photo",
  "compress-image",
  "compress-to-size",
  "resize-image",
  "crop-image",
  "rotate-image",
  "heic-to-jpg",
  "webp-to-jpg",
  "png-to-jpg",
  "jpg-to-png",
  "jpg-to-webp",
  "reverse-pages",
  "delete-blank",
  "insert-blank",
];

export type Option = { name: string; url: string; bestFor: string; files: string; checked: string };

/** Other tools people can pick instead. Each line comes from that project's own site. */
export const OPTIONS: Option[] = [
  {
    name: "BentoPDF",
    url: "https://www.bentopdf.com/",
    bestFor: "Open-source PDF tools you can host yourself. AGPL-3.0, with a paid licence for closed-source use.",
    files: "Processed in your browser.",
    checked: "2026-12-22",
  },
  {
    name: "Stirling PDF",
    url: "https://github.com/Stirling-Tools/Stirling-PDF",
    bestFor: "Teams that want their own PDF server with an API. It also has a desktop app.",
    files: "Processed on the computer or server you run it on.",
    checked: "2026-12-22",
  },
  {
    name: "iLovePDF",
    url: "https://www.ilovepdf.com/blog/delete-file-from-ilovepdf",
    bestFor: "People who are fine with uploading and want a well-known service.",
    files: "Uploaded to their servers, then deleted within 2 hours, they say.",
    checked: "2026-12-22",
  },
];

const count = (verdict: Verdict) => COMPARE_ROWS.filter((row) => row.verdict === verdict).length;

export const RIVAL_FAQ: FaqItem[] = [
  {
    q: `What is the best ${RIVAL.name} alternative?`,
    a: `We make iHateUpload, so weigh this with the evidence on this page. It is the closest match: free, no account, and files stay in your browser. We compared ${COMPARE_ROWS.length} features: iHateUpload is ahead on ${count("better")}, even on ${count("equal")} and behind on ${count("gap")}. To host the tools yourself, look at BentoPDF or Stirling PDF.`,
  },
  {
    q: `Does ${RIVAL.name} upload your files?`,
    a: "We saw no file upload when we watched its network traffic during a compress run on 2026-10-12. A Microsoft Clarity session recorder was running on the page.",
  },
  {
    q: "Does iHateUpload send anything to a server?",
    a: "Your files, never. Three tools send text: Ask PDF, Translate PDF and Summarize PDF read the PDF in your browser and send its text to Google Gemini. Each one says so on its page.",
  },
  {
    q: `Is ${RIVAL.name} the same site as iHatePDF.com?`,
    a: `They are different sites with different tools. This page compares ${RIVAL.name} only. We have not tested iHatePDF.com.`,
  },
];

export function comparePages(): CompareRow[] {
  return COMPARE_ROWS.filter((row) => row.slug);
}

export function getComparePage(slug: string): CompareRow | undefined {
  return COMPARE_ROWS.find((row) => row.slug === slug);
}

/** Search title and description of one side-by-side page. */
export function compareCopy(feature: string) {
  return {
    title: fitTitle(
      `${RIVAL.name} ${feature} Alternative — Side-by-Side Test`,
      `${RIVAL.name} ${feature} Alternative, Tested`,
      `${feature}: ${RIVAL.name} Alternative`,
    ),
    description: fitDescription(
      `${feature}: iHateUpload vs ${RIVAL.name}, both in-browser with no upload. What each does, how we tested it, and the result.`,
      `${feature}: iHateUpload vs ${RIVAL.name}, both with no upload. What each does, how we tested it, and the result.`,
    ),
  };
}
