import type { MediaUi } from "@/lib/media-tools/settings";

export type ToolId =
  | "image-to-pdf"
  | "merge-pdf"
  | "pdf-to-jpg"
  | "compress-pdf"
  | "split-pdf"
  | "extract-pages"
  | "protect-pdf"
  | "unlock-pdf"
  | "rotate-pdf"
  | "organize-pdf"
  | "sign-pdf"
  | "annotate-pdf"
  | "password-generator"
  | "invoice-generator"
  | "csv-studio"
  | "color-picker"
  | "qr-generator"
  | "receipt-generator"
  | "file-inspector"
  | "markdown-editor"
  | "gradient-generator"
  | "json-formatter"
  | "base64-converter"
  | "diff-checker"
  | "jwt-decoder"
  | "text-case-converter"
  | "background-remover"
  | "image-upscaler"
  | "barcode-generator"
  | "base64-to-image"
  | "merge-excel"
  | "pdf-studio"
  | "social-image-maker"
  | "collage-maker"
  | "word-counter"
  | "regex-tester"
  | "create-pdf"
  | "fill-pdf-form"
  | "edit-pdf"
  | "crop-pdf"
  | "redact-pdf"
  | "compare-pdfs"
  | "extract-text"
  | "extract-images"
  | "header-footer"
  | "reverse-pages"
  | "delete-blank"
  | "insert-blank"
  | "invert-pdf"
  | "n-up"
  | "page-size"
  | "pdf-to-png"
  | "pdf-to-word"
  | "pdf-to-pptx"
  | "pdf-to-html"
  | "pdf-to-markdown"
  | "pdf-to-epub"
  | "pdf-to-excel"
  | "watermark-pdf"
  | "page-numbers"
  | "flatten-pdf"
  | "repair-pdf"
  | "alternate-mix"
  | "pdf-to-zip"
  | "pdf-to-pdfa"
  | "png-to-pdf"
  | "ocr-pdf"
  | "word-to-pdf"
  | "excel-to-pdf"
  | "pptx-to-pdf"
  | "markdown-to-pdf"
  | "csv-to-pdf"
  | "html-to-pdf"
  | "epub-to-pdf"
  | "scan-to-pdf"
  | "strip-metadata"
  | "edit-metadata"
  | "bates-numbering"
  | "ask-pdf"
  | "translate-pdf"
  | "summarize-pdf"
  | "heic-to-jpg"
  | "heic-to-pdf"
  | "compress-image"
  | "resize-image"
  | "webp-to-jpg"
  | "png-to-jpg"
  | "jpg-to-png"
  | "jpg-to-webp"
  | "crop-image"
  | "rotate-image"
  | "compress-to-size"
  | "batch-image-studio"
  | "resume-builder"
  | "image-to-text"
  | "image-to-excel"
  | "signature-generator"
  | "passport-photo"
  | "exam-photo"
  | "remove-photo-metadata"
  | "redact-image"
  | "watermark-image"
  | "join-images"
  | "split-image"
  | "remove-white-background"
  | "photo-editor"
  | "screenshot-studio"
  | "round-image"
  | "social-image"
  | "convert-image"
  | "webp-to-png"
  | "png-to-webp"
  | "avif-to-jpg"
  | "svg-to-png"
  | "make-gif"
  | "favicon-generator"
  | "delete-pages"
  | "pdf-booklet"
  | "pdf-margins"
  | "change-pdf-password"
  | "extract-attachments"
  | "pdf-info"
  | "pdf-privacy-check"
  | "pdf-to-webp"
  | "pdf-to-tiff"
  | "tiff-to-pdf"
  | "svg-to-pdf"
  | "gif-to-pdf"
  | "bmp-to-pdf"
  | "text-to-pdf"
  | "file-compare"
  | "duplicate-files"
  | "create-zip"
  | "extract-zip"
  | "extract-rar"
  | "encrypt-file"
  | "decrypt-file"
  | "file-checksum"
  | "csv-to-excel"
  | "json-to-excel"
  | "csv-to-json"
  | "json-to-csv"
  | "srt-to-vtt"
  | "vtt-to-srt"
  | "yaml-to-json"
  | "json-to-yaml"
  | "xml-to-json"
  | "json-to-xml"
  | "split-csv"
  | "merge-csv"
  | "gif-to-mp4"
  | "compress-gif"
  | "resize-gif"
  | "gif-speed"
  | "reverse-gif"
  | "crop-gif"
  | "rotate-gif"
  | "split-gif"
  | "audio-to-video"
  | "add-audio-to-video"
  | "add-subtitles-to-video"
  | "watermark-video"
  | "excel-to-csv"
  | "excel-to-json"
  | "image-to-base64"
  | "read-qr-code"
  | "read-barcode"
  | "image-palette"
  | "image-to-svg"
  | "black-white-image"
  | "trim-video"
  | "compress-video"
  | "convert-video"
  | "mute-video"
  | "merge-video"
  | "crop-video"
  | "resize-video"
  | "rotate-video"
  | "change-video-speed"
  | "video-to-gif"
  | "video-to-images"
  | "video-to-mp3"
  | "convert-audio"
  | "trim-audio"
  | "join-audio"
  | "change-audio-volume"
  | "change-audio-speed"
  | "remove-silence"
  | "reverse-audio";

export type ToolDefinition = {
  id: ToolId;
  slug: ToolId;
  title: string;
  shortTitle: string;
  description: string;
  accept: string;
  multiple: boolean;
  /** Input order changes the output, so the file list offers reordering. */
  ordered: boolean;
  actionLabel: string;
  /** Search-intent title (template appends `| iHateUpload`). */
  seoTitle: string;
  seoDescription: string;
  /** Crawlable how-to steps for the tool page. */
  seoHowTo: [string, string, string];
  showInNav: boolean;
  /** "file" covers general files and standalone utilities outside the media and PDF workflows. */
  kind: "image" | "pdf" | "file" | "media";
  ui:
    | MediaUi
    | "none"
    | "md-to-pdf"
    | "excel-to-pdf"
    | "csv-to-pdf"
    | "html-to-pdf"
    | "epub-to-pdf"
    | "pptx-to-pdf"
    | "password"
    | "archive-password"
    | "password-confirm"
    | "rotate"
    | "split"
    | "pdf-image"
    | "pdf-png"
    | "pdf-to-word"
    | "pdf-to-pptx"
    | "pdf-to-html"
    | "pdf-to-markdown"
    | "pdf-to-epub"
    | "pdf-to-excel"
    | "organize"
    | "resize"
    | "compress"
    | "extract"
    | "sign"
    | "markup"
    | "create"
    | "fill-form"
    | "edit"
    | "crop"
    | "redact"
    | "compare"
    | "header-footer"
    | "protect"
    | "unlock"
    | "extract-images"
    | "extract-text"
    | "insert-blank"
    | "invert"
    | "flatten"
    | "nup"
    | "alternate-mix"
    | "pdf-to-zip"
    | "pdfa"
    | "page-size"
    | "watermark"
    | "page-numbers"
    | "bates-numbering"
    | "metadata"
    | "ocr"
    | "ask"
    | "translate"
    | "summarize"
    | "scan"
    | "image-crop"
    | "image-turn"
    | "target-kb"
    | "photo-metadata"
    | "image-redact"
    | "image-watermark"
    | "image-join"
    | "image-split"
    | "image-batch"
    | "image-convert"
    | "svg-png"
    | "image-cutout"
    | "photo-editor"
    | "screenshot-studio"
    | "image-round"
    | "image-mono"
    | "gif"
    | "social"
    | "delete-pages"
    | "booklet"
    | "margins"
    | "change-password"
    | "pdf-webp"
    | "pdf-tiff"
    | "image-pdf"
    | "text-to-pdf"
    | "create-zip"
    | "checksum"
    | "palette"
    | "trace"
    | "split-csv"
    | "merge-csv"
    | "audio-video"
    | "compress-gif"
    | "add-audio"
    | "burn-subtitles"
    | "resize-gif"
    | "gif-speed"
    | "reverse-gif"
    | "rotate-gif";
};

/** Every picture with pixels that a current browser opens, plus HEIC, which we decode ourselves. */
const ANY_PHOTO =
  "image/jpeg,image/png,image/webp,image/avif,image/gif,image/bmp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.avif,.gif,.bmp,.heic,.heif";
const ANY_IMAGE = `${ANY_PHOTO},image/svg+xml,.svg`;
const VIDEO =
  "video/mp4,video/quicktime,video/webm,video/x-matroska,.mp4,.m4v,.mov,.webm,.mkv";
/** Sound tools also take a video and work on its sound. */
const SOUND =
  "audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/x-wav,audio/ogg,audio/flac,.mp3,.m4a,.aac,.wav,.ogg,.oga,.opus,.flac," +
  VIDEO;

export const TOOLS: ToolDefinition[] = [
  {
    id: "image-to-pdf",
    slug: "image-to-pdf",
    title: "Image to PDF",
    shortTitle: "JPG → PDF",
    description:
      "Turn JPG, PNG and other pictures into a single PDF. Runs entirely on your device.",
    accept: `${ANY_IMAGE},image/tiff,.tif,.tiff`,
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "JPG to PDF Converter Free — No Upload",
    seoDescription:
      "Convert JPG, PNG, WebP, HEIC, TIFF and more to PDF online free. No upload, no signup, no watermark — files stay in your browser.",
    seoHowTo: [
      "Choose one or more pictures: JPG, PNG, WebP, HEIC, GIF, BMP, SVG or TIFF.",
      "Click Create PDF to build the document on this device.",
      "Download your PDF — nothing was uploaded.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-pdf",
  },
  {
    id: "png-to-pdf",
    slug: "png-to-pdf",
    title: "PNG to PDF",
    shortTitle: "PNG → PDF",
    description:
      "Turn PNG images into a single PDF. Same local path as Image to PDF.",
    accept: "image/png,.png",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "PNG to PDF Converter Free — No Upload",
    seoDescription:
      "Convert PNG to PDF online free. Build the document in your browser — no upload, no watermark.",
    seoHowTo: [
      "Choose one or more PNG images.",
      "Click Create PDF to build the document locally.",
      "Download the PDF.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-pdf",
  },
  {
    id: "merge-pdf",
    slug: "merge-pdf",
    title: "Merge PDF",
    shortTitle: "Merge PDF",
    description:
      "Combine PDFs, and pictures if you like, into one file. Order stays as you picked. No upload.",
    accept: `application/pdf,.pdf,${ANY_IMAGE},image/tiff,.tif,.tiff`,
    multiple: true,
    ordered: true,
    actionLabel: "Merge PDFs",
    seoTitle: "Merge PDF Online Free — No Upload",
    seoDescription:
      "Merge PDF files online free in your browser. Combine multiple PDFs privately — no upload, no watermark, no signup.",
    seoHowTo: [
      "Add two or more PDFs in the order you want. Photos and scans can go in too.",
      "Click Merge PDFs to combine them locally.",
      "Download the single merged PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "none",
  },
  {
    id: "pdf-to-jpg",
    slug: "pdf-to-jpg",
    title: "PDF to JPG",
    shortTitle: "PDF → JPG",
    description:
      "Export every PDF page as a JPG image. Useful for sharing or editing.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to JPG",
    seoTitle: "PDF to JPG Converter Free — No Upload",
    seoDescription:
      "Convert PDF to JPG online free, many PDFs at once. Export every page as an image in your browser — no upload, no watermark.",
    seoHowTo: [
      "Drop one PDF or many into the workspace.",
      "Pick a resolution and JPG quality, or switch to PNG, then click Convert to JPG.",
      "Download the images, or all pages as one zip.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-image",
  },
  {
    id: "pdf-to-word",
    slug: "pdf-to-word",
    title: "PDF to Word",
    shortTitle: "PDF → Word",
    description:
      "Turn a PDF into a Word file you can edit. Paragraphs, lists, tables and pictures stay in order.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to Word",
    seoTitle: "PDF to Word Converter Free — No Upload",
    seoDescription:
      "Convert PDF to editable Word (.docx) free. Keeps headings, lists, tables and pictures, reads scanned pages, runs in your browser. No upload, no watermark.",
    seoHowTo: [
      "Drop one or more PDF files into the workspace.",
      "Pick the layout (Editable text or Exact layout), then click Convert to Word.",
      "Download the .docx. Nothing was uploaded.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-to-word",
  },
  {
    id: "pdf-to-pptx",
    slug: "pdf-to-pptx",
    title: "PDF to PowerPoint",
    shortTitle: "PDF → PowerPoint",
    description:
      "Turn each PDF page into a slide you can edit: real text boxes, tables, pictures and shapes where they were on the page.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to PowerPoint",
    seoTitle: "PDF to PowerPoint Free — Editable PPTX, No Upload",
    seoDescription:
      "Convert PDF to editable PowerPoint (.pptx) free. Text, tables, pictures and shapes stay in place, scans are read with OCR. Runs in your browser, no upload.",
    seoHowTo: [
      "Drop one or more PDF files into the workspace.",
      "Pick editable slides or page pictures, a slide size and the pages, then click Convert to PowerPoint.",
      "Download the .pptx and edit it in PowerPoint, Keynote or Google Slides.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-to-pptx",
  },
  {
    id: "pdf-to-html",
    slug: "pdf-to-html",
    title: "PDF to HTML",
    shortTitle: "PDF → HTML",
    description:
      "Turn a PDF into a web page: real headings, paragraphs, lists, tables and pictures, or an exact copy of each page with selectable text.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to HTML",
    seoTitle: "PDF to HTML Converter Free — Clean HTML, No Upload",
    seoDescription:
      "Convert PDF to HTML free. Clean markup with headings, lists, tables and images, or an exact page layout with selectable text. Nothing is uploaded.",
    seoHowTo: [
      "Drop one or more PDF files into the workspace.",
      "Pick a reflowing page, an exact layout or page pictures, whether you want one .html file or a zip, and the pages.",
      "Click Convert to HTML, check the preview, and download the page.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-to-html",
  },
  {
    id: "pdf-to-markdown",
    slug: "pdf-to-markdown",
    title: "PDF to Markdown",
    shortTitle: "PDF → Markdown",
    description:
      "Turn a PDF into clean Markdown: # headings, lists, pipe tables, links and pictures. Ready for GitHub, Notion, Obsidian or an AI prompt.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to Markdown",
    seoTitle: "PDF to Markdown Converter Free — Tables, No Upload",
    seoDescription:
      "Convert PDF to Markdown free, many files at once. Real headings, lists, GitHub tables, links and pictures; scans read with OCR. No upload, no sign-up.",
    seoHowTo: [
      "Drop one or more PDF files into the workspace.",
      "Pick one .md file, or a zip that keeps the pictures, and the pages.",
      "Click Convert to Markdown, copy the text or download the files.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-to-markdown",
  },
  {
    id: "pdf-to-epub",
    slug: "pdf-to-epub",
    title: "PDF to EPUB",
    shortTitle: "PDF → EPUB",
    description:
      "Turn a PDF into an e-book whose text fits any screen: chapters, a contents list, pictures and a cover. For Apple Books, Kobo and Kindle.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to EPUB",
    seoTitle: "PDF to EPUB Converter Free — With Chapters, No Upload",
    seoDescription:
      "Convert PDF to EPUB free. Headings become chapters with a contents list, text reflows on any e-reader, scans are read with OCR. No upload, no sign-up.",
    seoHowTo: [
      "Drop one or more PDF files into the workspace.",
      "Set the title and author if the PDF has none, and pick the pages.",
      "Click Convert to EPUB, then open the book in your reading app or send it to your e-reader.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-to-epub",
  },
  {
    id: "pdf-to-excel",
    slug: "pdf-to-excel",
    title: "PDF to Excel",
    shortTitle: "PDF → Excel",
    description:
      "Turn the tables in a PDF into an Excel workbook. Numbers, dates and percentages arrive as real cells, not text.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to Excel",
    seoTitle: "PDF to Excel Converter Free — No Upload",
    seoDescription:
      "Convert PDF tables to Excel (.xlsx) free. Numbers and dates become real cells, tables across pages join into one sheet, scans read with OCR. No upload.",
    seoHowTo: [
      "Drop one or more PDF files into the workspace.",
      "Click Convert to Excel. Bank statements come out as one Transactions sheet; other tables each get a sheet.",
      "Download the .xlsx. Nothing was uploaded.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-to-excel",
  },
  {
    id: "pdf-to-png",
    slug: "pdf-to-png",
    title: "PDF to PNG",
    shortTitle: "PDF → PNG",
    description:
      "Export every PDF page as a PNG image. Stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to PNG",
    seoTitle: "PDF to PNG Converter Free — No Upload",
    seoDescription:
      "Convert PDF to PNG online free, many PDFs at once. Export every page as a PNG in your browser — no upload.",
    seoHowTo: [
      "Drop one PDF or many into the workspace.",
      "Pick a resolution (72 to 600 DPI), then click Convert to PNG.",
      "Download the images, or all pages as one zip.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-png",
  },
  {
    id: "compress-pdf",
    slug: "compress-pdf",
    title: "Compress PDF",
    shortTitle: "Compress PDF",
    description:
      "Shrink PDF size for email and uploads. Text stays selectable. Processing stays on this device.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Compress PDF",
    seoTitle: "Compress PDF Online Free — No Upload",
    seoDescription:
      "Compress PDF free, or to an exact size like 200 KB or 1 MB. Images shrink to print or email sharpness, text stays selectable. No upload, no daily limits.",
    seoHowTo: [
      "Choose the PDF you want to shrink.",
      "Pick Light for print, Medium for email, or set a target size like 500 KB.",
      "Download the smaller PDF. Text, links, and forms stay as they were.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "compress",
  },
  {
    id: "split-pdf",
    slug: "split-pdf",
    title: "Split PDF",
    shortTitle: "Split PDF",
    description:
      "Split one PDF by page, range, half or size, or let it find where each document starts in a combined scan.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Split PDF",
    seoTitle: "Split PDF Online Free — No Upload",
    seoDescription:
      "Split PDF online free into separate pages, or smart-split a combined scan into its documents. Runs in your browser — no upload, no signup.",
    seoHowTo: [
      "Choose the PDF you want to split.",
      "Pick how to split, then click Split PDF to build the files locally.",
      "Download individual pages or grab them all as a zip.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "split",
  },
  {
    id: "extract-pages",
    slug: "extract-pages",
    title: "Extract Pages",
    shortTitle: "Extract Pages",
    description:
      "Pull the pages you want into a new PDF. The rest stays behind. No upload.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Extract pages",
    seoTitle: "Extract PDF Pages Free — No Upload",
    seoDescription:
      "Extract PDF pages online free. Keep only the pages you need in a new file — private, in your browser, no upload.",
    seoHowTo: [
      "Choose the PDF you want pages from.",
      "Click the pages to keep, or type them like 1-3, 7.",
      "Download the new PDF with only those pages, or one PDF per page.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "extract",
  },
  {
    id: "protect-pdf",
    slug: "protect-pdf",
    title: "Protect PDF",
    shortTitle: "Protect PDF",
    description:
      "Add a password so opening the PDF requires it. Encryption stays on this device.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Protect PDF",
    seoTitle: "Protect PDF with Password Free — No Upload",
    seoDescription:
      "Password-protect a PDF online free. Encrypt PDFs in your browser — no upload, no signup.",
    seoHowTo: [
      "Choose the PDF to protect.",
      "Enter and confirm a password.",
      "Download the encrypted PDF created on this device.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "protect",
  },
  {
    id: "unlock-pdf",
    slug: "unlock-pdf",
    title: "Unlock PDF",
    shortTitle: "Unlock PDF",
    description:
      "Remove password protection from a PDF you can open. Runs locally.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Unlock PDF",
    seoTitle: "Unlock PDF Online Free — No Upload",
    seoDescription:
      "Unlock PDF online free when you know the password. Remove PDF password in your browser — files stay private.",
    seoHowTo: [
      "Choose a password-protected PDF you can open.",
      "Enter the correct password.",
      "Download the unlocked PDF created locally.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "unlock",
  },
  {
    id: "rotate-pdf",
    slug: "rotate-pdf",
    title: "Rotate PDF",
    shortTitle: "Rotate PDF",
    description:
      "Rotate or mirror pages by 90°, 180°, or 270°. Text stays text. Processing stays on this device.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Rotate PDF",
    seoTitle: "Rotate PDF Online Free — No Upload",
    seoDescription:
      "Rotate PDF pages online free by 90°, 180°, or 270°. Fix sideways scans in your browser — no upload.",
    seoHowTo: [
      "Choose the PDF with pages that need rotating.",
      "Pick 90°, 180°, or 270°.",
      "Download the rotated PDF.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "rotate",
  },
  {
    id: "organize-pdf",
    slug: "organize-pdf",
    title: "Organize PDF",
    shortTitle: "Organize PDF",
    description:
      "Reorder or remove pages, then save a new PDF. Nothing is uploaded.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Save PDF",
    seoTitle: "Organize PDF Pages Free — No Upload",
    seoDescription:
      "Organize PDF pages online free. Reorder or delete pages in your browser — private and free.",
    seoHowTo: [
      "Choose a PDF to reorganize.",
      "Move or remove pages in the list.",
      "Save and download the new PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "organize",
  },
  {
    id: "sign-pdf",
    slug: "sign-pdf",
    title: "Sign PDF",
    shortTitle: "Sign PDF",
    description:
      "Draw, type, or stamp a signature on a page. The ink stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Sign PDF",
    seoTitle: "Sign PDF Online Free — No Upload",
    seoDescription:
      "Sign a PDF online free. Draw, type, or stamp your signature in the browser — no upload, no watermark.",
    seoHowTo: [
      "Choose the PDF you want to sign.",
      "Draw, type, or upload a signature and place it on the page.",
      "Download the signed PDF created on this device.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "sign",
  },
  {
    id: "annotate-pdf",
    slug: "annotate-pdf",
    title: "Annotate PDF",
    shortTitle: "Annotate PDF",
    description:
      "Highlight, underline, draw, add shapes and leave notes. Saved as real comments other PDF apps can open, edit and reply to.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Save PDF",
    seoTitle: "Annotate PDF Free — Highlight & Comment, No Upload",
    seoDescription:
      "Highlight, underline, draw on and comment on a PDF online free. Saved as real PDF comments, made in your browser with no upload.",
    seoHowTo: [
      "Choose the PDF you want to mark up.",
      "Pick a tool and drag over words, draw, or click to leave a note.",
      "Save the PDF with comments others can edit, or as fixed marks.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "markup",
  },
  {
    id: "password-generator",
    slug: "password-generator",
    title: "Password Generator",
    shortTitle: "Password Generator",
    description: "Create a strong random password with the length and characters you choose.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Generate password",
    seoTitle: "Free Online Password Generator — No Upload",
    seoDescription: "Create a strong random password with the length and characters you choose. Everything runs in your browser.",
    seoHowTo: [
      "Choose the length and character sets.",
      "Generate a password or use the first suggestion.",
      "Copy it to your password manager.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "invoice-generator",
    slug: "invoice-generator",
    title: "Invoice Generator",
    shortTitle: "Invoice Generator",
    description: "Make an invoice with itemized charges, tax and discounts. Print it or save a PDF.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Create invoice",
    seoTitle: "Free Online Invoice Generator — No Upload",
    seoDescription: "Make an invoice with itemized charges, tax and discounts. Print it or save a PDF. Everything runs in your browser.",
    seoHowTo: [
      "Enter your business and customer details.",
      "Add items, quantities and rates. Check the total.",
      "Print the invoice or save it as a PDF.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "csv-studio",
    slug: "csv-studio",
    title: "CSV Studio",
    shortTitle: "CSV Studio",
    description: "View, edit, sort and clean CSV or TSV data. Find rows and remove duplicates.",
    accept: "text/csv,text/tab-separated-values,.csv,.tsv",
    multiple: false,
    ordered: false,
    actionLabel: "Open CSV",
    seoTitle: "Free Online CSV Studio — No Upload",
    seoDescription: "View, edit, sort and clean CSV or TSV data. Find rows and remove duplicates. Everything runs in your browser.",
    seoHowTo: [
      "Choose a CSV or TSV file, or paste a table.",
      "Search, sort or edit cells and review the rows.",
      "Download the edited data as Excel, CSV, TSV or JSON.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "color-picker",
    slug: "color-picker",
    title: "Color Picker",
    shortTitle: "Pick a color",
    description: "Pick a color, copy HEX, RGB, HSL or HSV values and explore tints and shades.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Pick a color",
    seoTitle: "Free Color Picker and HEX to RGB Converter",
    seoDescription: "Choose a color, adjust hue and opacity, then copy HEX, RGB, HSL or HSV values.",
    seoHowTo: [
      "Paste a HEX, RGB or HSL color or use the picker.",
      "Adjust the sliders or choose a lighter or darker swatch.",
      "Copy the color in the format you need.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "qr-generator",
    slug: "qr-generator",
    title: "QR Code Generator",
    shortTitle: "QR Code Generator",
    description: "Turn links, text and Wi-Fi details into QR codes. Download a PNG or SVG.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Create QR code",
    seoTitle: "Free Online QR Code Generator — No Upload",
    seoDescription: "Turn links, text and Wi-Fi details into QR codes. Download a PNG or SVG. Everything runs in your browser.",
    seoHowTo: [
      "Enter a link, text or Wi-Fi details.",
      "Choose colors and error correction, then check the preview.",
      "Save a PNG for screens or a scalable SVG for print.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "receipt-generator",
    slug: "receipt-generator",
    title: "Receipt Generator",
    shortTitle: "Receipt Generator",
    description: "Record a payment with itemized charges, tax, discounts and a payment method. Print it or save a PDF.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Create receipt",
    seoTitle: "Free Online Receipt Generator — No Upload",
    seoDescription: "Record a payment with itemized charges, tax, discounts and a payment method. Print it or save a PDF. Everything runs in your browser.",
    seoHowTo: [
      "Enter the receipt number, date and payment method.",
      "Add the business, payer, items and taxes.",
      "Confirm the amount paid and print or save the receipt as a PDF.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "file-inspector",
    slug: "file-inspector",
    title: "File Inspector",
    shortTitle: "File Inspector",
    description: "Check file signatures, metadata and SHA-256. See whether a file matches its extension.",
    accept: "*/*",
    multiple: false,
    ordered: false,
    actionLabel: "Inspect file",
    seoTitle: "Free Online File Inspector — No Upload",
    seoDescription: "Check file signatures, metadata and SHA-256. See whether a file matches its extension. Everything runs in your browser.",
    seoHowTo: [
      "Choose a file to inspect.",
      "Compare the detected type with the filename.",
      "Review the metadata, checksum and opening bytes.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "markdown-editor",
    slug: "markdown-editor",
    title: "Markdown Editor",
    shortTitle: "Markdown Editor",
    description: "Write Markdown with a live preview, then export Markdown, HTML or PDF.",
    accept: "text/markdown,.md,.markdown",
    multiple: false,
    ordered: false,
    actionLabel: "Edit Markdown",
    seoTitle: "Free Online Markdown Editor — No Upload",
    seoDescription: "Write Markdown with a live preview, then export Markdown, HTML or PDF. Everything runs in your browser.",
    seoHowTo: [
      "Open a Markdown file or start typing.",
      "Use the formatting toolbar and check the preview.",
      "Save Markdown or HTML, or use the print dialog to save a PDF.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "gradient-generator",
    slug: "gradient-generator",
    title: "Gradient Generator",
    shortTitle: "Gradient Generator",
    description: "Design linear and radial gradients. Copy CSS or save a PNG or SVG.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Make gradient",
    seoTitle: "Free Online Gradient Generator — No Upload",
    seoDescription: "Design linear and radial gradients. Copy CSS or save a PNG or SVG. Everything runs in your browser.",
    seoHowTo: [
      "Start from a preset or choose colors.",
      "Adjust the stops and direction in the preview.",
      "Copy the CSS or download a PNG or SVG.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "json-formatter",
    slug: "json-formatter",
    title: "JSON Formatter",
    shortTitle: "JSON Formatter",
    description: "Validate, format and minify JSON while keeping large numbers intact.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Open JSON Formatter",
    seoTitle: "Free Online JSON Formatter — No Upload",
    seoDescription: "Validate, format and minify JSON while keeping large numbers intact. Everything runs in your browser.",
    seoHowTo: [
      "Paste JSON or load the example.",
      "Choose two spaces, four spaces, tabs or Minify.",
      "Copy the result or download a JSON file.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "base64-converter",
    slug: "base64-converter",
    title: "Base64 Converter",
    shortTitle: "Base64 Converter",
    description: "Encode UTF-8 text or decode standard and URL-safe Base64.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Open Base64 Converter",
    seoTitle: "Free Online Base64 Converter — No Upload",
    seoDescription: "Encode UTF-8 text or decode standard and URL-safe Base64. Everything runs in your browser.",
    seoHowTo: [
      "Choose Encode, Encode URL-safe or Decode.",
      "Paste text or a Base64 string.",
      "Copy the result or download it as text.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "diff-checker",
    slug: "diff-checker",
    title: "Diff Checker",
    shortTitle: "Diff Checker",
    description: "Compare two texts and highlight added and removed lines or words.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Open Diff Checker",
    seoTitle: "Free Online Diff Checker — No Upload",
    seoDescription: "Compare two texts and highlight added and removed lines or words. Everything runs in your browser.",
    seoHowTo: [
      "Paste the original and revised texts.",
      "Choose Lines or Words.",
      "Click Compare to review additions and deletions.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "jwt-decoder",
    slug: "jwt-decoder",
    title: "JWT Decoder",
    shortTitle: "JWT Decoder",
    description: "Inspect the header and payload of a JSON Web Token locally. Signatures are unverified.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Open JWT Decoder",
    seoTitle: "Free Online JWT Decoder — No Upload",
    seoDescription: "Inspect the header and payload of a JSON Web Token locally. Signatures are unverified. Everything runs in your browser.",
    seoHowTo: [
      "Paste a three-part token without the Bearer prefix.",
      "Read the decoded header and payload.",
      "Clear the token when you finish.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "text-case-converter",
    slug: "text-case-converter",
    title: "Text Case Converter",
    shortTitle: "Text Case Converter",
    description: "Switch between uppercase, lowercase, title case, sentence case and code naming styles.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Open Text Case Converter",
    seoTitle: "Free Online Text Case Converter — No Upload",
    seoDescription: "Switch between uppercase, lowercase, title case, sentence case and code naming styles. Everything runs in your browser.",
    seoHowTo: [
      "Paste text or load the example.",
      "Choose a case style to see the result.",
      "Copy or download the converted text.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "background-remover",
    slug: "background-remover",
    title: "Background Remover",
    shortTitle: "Background Remover",
    description: "Remove the background with on-device AI or a manual outline. Brush over the edges to refine the cutout.",
    accept: ANY_PHOTO,
    multiple: false,
    ordered: false,
    actionLabel: "Open Background Remover",
    seoTitle: "Free Online Background Remover — No Upload",
    seoDescription: "Remove the background with on-device AI or a manual outline. Brush over the edges to refine the cutout. Everything runs in your browser.",
    seoHowTo: [
      "Choose a photo and run AI or outline the subject by hand.",
      "For a manual outline, choose Keep inside. Use Erase or Restore to adjust the edges.",
      "Download a transparent PNG.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "image-upscaler",
    slug: "image-upscaler",
    title: "Image Upscaler",
    shortTitle: "Image Upscaler",
    description: "Enlarge photos with local AI at 2× or 4×, or use smooth and pixel-art scaling up to 4×.",
    accept: ANY_PHOTO,
    multiple: false,
    ordered: false,
    actionLabel: "Open Image Upscaler",
    seoTitle: "Free Online Image Upscaler — No Upload",
    seoDescription: "Enlarge photos with local AI at 2× or 4×, or use smooth and pixel-art scaling up to 4×. Everything runs in your browser.",
    seoHowTo: [
      "Choose a picture.",
      "Choose a scale. For eligible photos, select Enhance with AI.",
      "Check the output dimensions and download the PNG.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "barcode-generator",
    slug: "barcode-generator",
    title: "Barcode Generator",
    shortTitle: "Barcode Generator",
    description: "Create Code 128, EAN, UPC, Code 39 and ITF-14 barcodes in PNG or SVG.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Open Barcode Generator",
    seoTitle: "Free Online Barcode Generator — No Upload",
    seoDescription: "Create Code 128, EAN, UPC, Code 39 and ITF-14 barcodes in PNG or SVG. Everything runs in your browser.",
    seoHowTo: [
      "Choose the barcode type.",
      "Enter your value and check the preview.",
      "Download PNG for a bitmap or SVG for printing.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "base64-to-image",
    slug: "base64-to-image",
    title: "Base64 to Image",
    shortTitle: "Base64 to Image",
    description: "Preview a Base64 image and save its original bytes as a picture.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Open Base64 to Image",
    seoTitle: "Free Online Base64 to Image — No Upload",
    seoDescription: "Preview a Base64 image and save its original bytes as a picture. Everything runs in your browser.",
    seoHowTo: [
      "Paste raw Base64 or an image data URI.",
      "Click Preview image.",
      "Check the picture and download it in its original format.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "merge-excel",
    slug: "merge-excel",
    title: "Excel Merger",
    shortTitle: "Excel Merger",
    description: "Combine visible sheets from multiple workbooks into one XLSX. Keeps saved values and number formats only.",
    accept: ".xlsx,.xls,.xlsm,.xlsb,.ods,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.ms-excel.sheet.macroenabled.12,application/vnd.ms-excel.sheet.binary.macroenabled.12,application/vnd.oasis.opendocument.spreadsheet",
    multiple: true,
    ordered: true,
    actionLabel: "Merge spreadsheets",
    seoTitle: "Free Online Excel Merger — No Upload",
    seoDescription: "Combine visible sheets from multiple workbooks into one XLSX. Keeps saved values and number formats only. Everything runs in your browser.",
    seoHowTo: [
      "Add two or more spreadsheets.",
      "Arrange the workbooks in order. Each visible sheet becomes a separate tab.",
      "Click Merge spreadsheets and save the XLSX.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "pdf-studio",
    slug: "pdf-studio",
    title: "PDF Studio",
    shortTitle: "PDF Studio",
    description: "Combine documents, rotate or reorder pages and extract selections into a new PDF.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Open PDF Studio",
    seoTitle: "Free Online PDF Studio — No Upload",
    seoDescription: "Combine documents, rotate or reorder pages and extract selections into a new PDF. Your files stay on your device.",
    seoHowTo: [
      "Add unlocked PDFs to the workspace.",
      "Move, rotate or remove pages. Select pages to extract a separate document.",
      "Save the result or continue to PDF Editor to change text.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "none",
  },
  {
    id: "social-image-maker",
    slug: "social-image-maker",
    title: "Social Image Maker",
    shortTitle: "Social Image Maker",
    description: "Design a post, story or banner with a photo, a color theme and custom typography.",
    accept: ANY_PHOTO,
    multiple: false,
    ordered: false,
    actionLabel: "Open Social Image Maker",
    seoTitle: "Free Online Social Image Maker — No Upload",
    seoDescription: "Design a post, story or banner with a photo, a color theme and custom typography. Your files stay on your device.",
    seoHowTo: [
      "Pick a platform size and a theme.",
      "Add a photo or use the gradient background. Set your headline and font.",
      "Download a PNG at the selected size.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "collage-maker",
    slug: "collage-maker",
    title: "Collage Maker",
    shortTitle: "Collage Maker",
    description: "Arrange up to 12 photos in a grid with custom spacing, borders, rounded corners and a caption.",
    accept: ANY_PHOTO,
    multiple: true,
    ordered: false,
    actionLabel: "Open Collage Maker",
    seoTitle: "Free Online Collage Maker — No Upload",
    seoDescription: "Arrange up to 12 photos in a grid with custom spacing, borders, rounded corners and a caption. Your files stay on your device.",
    seoHowTo: [
      "Add two to twelve pictures.",
      "Drag the names or use the arrows to rearrange them. Set columns, spacing and borders.",
      "Add an optional headline and download your collage.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "word-counter",
    slug: "word-counter",
    title: "Word Counter",
    shortTitle: "Word Counter",
    description: "Count words, characters, sentences and paragraphs and estimate reading time.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Count words",
    seoTitle: "Free Word and Character Counter — No Upload",
    seoDescription: "Count words and characters with or without spaces, check paragraphs and estimate reading time in your browser.",
    seoHowTo: [
      "Type or paste text into the editor.",
      "Read the counts and estimated reading time above the text.",
      "Select a passage to count it separately.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "regex-tester",
    slug: "regex-tester",
    title: "Regex Tester",
    shortTitle: "Regex Tester",
    description: "Test JavaScript regular expressions with live highlighting, capture groups and replacements.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Test regex",
    seoTitle: "Free Online Regex Tester — No Upload",
    seoDescription: "Test JavaScript regular expressions with live highlighting, capture groups and replacements. Everything runs in your browser.",
    seoHowTo: [
      "Enter a pattern and choose flags.",
      "Paste sample text and review matches and capture groups.",
      "Try a replacement and copy the result.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "create-pdf",
    slug: "create-pdf",
    title: "Create PDF",
    shortTitle: "Create PDF",
    description:
      "Write a letter, notice or report from a blank page and save it as a PDF. Headings, lists, tables, pictures and page numbers.",
    // Starts from nothing, so no file ever opens it.
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Create PDF",
    seoTitle: "Create PDF Online Free — Write and Save, No Upload",
    seoDescription:
      "Write a document in your browser and save it as a PDF free. Headings, lists, tables and pictures. Nothing you type is sent anywhere.",
    seoHowTo: [
      "Type or paste your text on the page.",
      "Add headings, lists, tables or pictures, and pick the paper and font.",
      "Click Create PDF to save it on this device.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "create",
  },
  {
    id: "fill-pdf-form",
    slug: "fill-pdf-form",
    title: "Fill PDF form",
    shortTitle: "Fill form",
    description:
      "Type into the boxes, tick, pick and date a PDF form, then keep it editable or flatten it. The form stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Save filled PDF",
    seoTitle: "Fill PDF Form Online Free — No Upload",
    seoDescription:
      "Fill a PDF form online free. Text boxes, checkboxes, radio buttons, dropdowns and dates, filled in your browser. Keep it editable or flatten it. No upload.",
    seoHowTo: [
      "Choose a PDF form with fillable fields.",
      "Type, tick and pick right on the page. Required fields are marked.",
      "Keep the fields editable or flatten them, then download the filled PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "fill-form",
  },
  {
    id: "edit-pdf",
    slug: "edit-pdf",
    title: "Edit PDF",
    shortTitle: "Edit PDF",
    description:
      "Click words on a page to change them. Find and replace across pages. The old letters are removed from the file; scans are read with OCR in this tab.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Save PDF",
    seoTitle: "Edit PDF Online Free — Add Text, No Upload",
    seoDescription:
      "Edit a PDF online free. Click a line to change it in your browser. The old letters are deleted from the file, not hidden. No upload.",
    seoHowTo: [
      "Choose the PDF you want to mark up.",
      "Click a line to change it. Scans are read first. Or add text, an image, or a highlight.",
      "Download the PDF. The original letters under an edit are gone from the file, not just covered.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "edit",
  },
  {
    id: "crop-pdf",
    slug: "crop-pdf",
    title: "Crop PDF",
    shortTitle: "Crop PDF",
    description:
      "Trim margins on every page. The crop box stays on this device.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Crop PDF",
    seoTitle: "Crop PDF Online Free — No Upload",
    seoDescription:
      "Crop PDF pages online free. Trim margins in your browser — no upload, no watermark.",
    seoHowTo: [
      "Choose one PDF or several. The same crop applies to every file.",
      "Drag the crop box to the area you want to keep.",
      "Download the cropped PDFs, one by one or as a zip.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "crop",
  },
  {
    id: "redact-pdf",
    slug: "redact-pdf",
    title: "Redact PDF",
    shortTitle: "Redact PDF",
    description:
      "Find emails, phones, cards, Aadhaar, PAN and more, or draw boxes. The covered pixels are destroyed in this tab.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Redact PDF",
    seoTitle: "Redact PDF Online Free — No Upload",
    seoDescription:
      "Redact a PDF online free. Auto-find emails, phones, cards, Aadhaar, PAN, IBAN and SSN, or draw boxes. Pixels are destroyed in your browser — no upload.",
    seoHowTo: [
      "Choose one PDF or several. The first one is shown for review.",
      "Scan for personal info and untick anything to keep, or draw boxes over what must disappear.",
      "Download the redacted PDFs. Boxes you drew and the kinds of data you accepted are blacked out in every file.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "redact",
  },
  {
    id: "compare-pdfs",
    slug: "compare-pdfs",
    title: "Compare PDFs",
    shortTitle: "Compare PDFs",
    description:
      "Put two PDFs side by side and read a text-line diff. Stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: true,
    actionLabel: "Compare PDFs",
    seoTitle: "Compare PDFs Online Free — No Upload",
    seoDescription:
      "Compare two PDFs online free. Synced page previews and a text diff in your browser — no upload.",
    seoHowTo: [
      "Choose the two PDFs to compare. First file is the left side.",
      "Flip pages together, then run the text diff.",
      "Download the line diff. The files never left this tab.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "compare",
  },
  {
    id: "extract-text",
    slug: "extract-text",
    title: "Extract Text",
    shortTitle: "Extract text",
    description:
      "Copy the text out of a PDF into a .txt file. Scans and photos can be read with OCR. Stays in this tab.",
    accept: "application/pdf,.pdf,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp",
    multiple: true,
    ordered: false,
    actionLabel: "Extract text",
    seoTitle: "Extract Text from PDF Free — No Upload",
    seoDescription:
      "Extract text from a PDF online free. Copy selectable words in your browser — no upload.",
    seoHowTo: [
      "Choose a PDF with selectable text.",
      "Click Extract text. The words stay on this device.",
      "Download the .txt file.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "extract-text",
  },
  {
    id: "extract-images",
    slug: "extract-images",
    title: "Extract Images",
    shortTitle: "Extract images",
    description:
      "Pull embedded images out of a PDF at their native size. Stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Extract images",
    seoTitle: "Extract Images from PDF Free — No Upload",
    seoDescription:
      "Extract images from PDFs online free, many files at once. Pull embedded pictures in your browser — no upload.",
    seoHowTo: [
      "Choose one PDF or several that contain images.",
      "Click Extract images. Each picture is saved at its own size.",
      "Download the image, or a zip if there are several.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "extract-images",
  },
  {
    id: "header-footer",
    slug: "header-footer",
    title: "Headers and Footers",
    shortTitle: "Headers",
    description:
      "Add left, center, and right headers or footers. {page} {pages} {date} stay in this tab.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Add headers",
    seoTitle: "Add Headers and Footers to PDF Free — No Upload",
    seoDescription:
      "Add headers and footers to a PDF online free. Left, center, and right text in your browser — no upload.",
    seoHowTo: [
      "Choose the PDF that needs a header or footer.",
      "Type left, center, and right text. Use {page}, {pages}, or {date}.",
      "Download the stamped PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "header-footer",
  },
  {
    id: "reverse-pages",
    slug: "reverse-pages",
    title: "Reverse Pages",
    shortTitle: "Reverse pages",
    description:
      "Flip the page order of a PDF. Last page becomes first. Stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Reverse pages",
    seoTitle: "Reverse PDF Page Order Free — No Upload",
    seoDescription:
      "Reverse PDF pages online free. Flip the page order in your browser — no upload.",
    seoHowTo: [
      "Choose the PDF to reverse.",
      "Click Reverse pages. The last page becomes the first.",
      "Download the reversed PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "none",
  },
  {
    id: "delete-blank",
    slug: "delete-blank",
    title: "Delete Blank Pages",
    shortTitle: "Delete blanks",
    description:
      "Drop near-white pages from a PDF. The scan stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Delete blanks",
    seoTitle: "Delete Blank PDF Pages Free — No Upload",
    seoDescription:
      "Delete blank PDF pages online free. Drop empty pages in your browser — no upload.",
    seoHowTo: [
      "Choose a PDF that has empty pages.",
      "Click Delete blanks. Near-white pages are dropped.",
      "Download the tighter PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "none",
  },
  {
    id: "insert-blank",
    slug: "insert-blank",
    title: "Insert Blank Pages",
    shortTitle: "Insert blank",
    description:
      "Insert a blank page after a page you pick. Stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Insert blank",
    seoTitle: "Insert Blank PDF Pages Free — No Upload",
    seoDescription:
      "Insert a blank page into a PDF online free. Add empty pages in your browser — no upload.",
    seoHowTo: [
      "Choose the PDF.",
      "Pick the page to insert after. Use 0 to insert at the start.",
      "Download the PDF with the new blank page.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "insert-blank",
  },
  {
    id: "invert-pdf",
    slug: "invert-pdf",
    title: "Invert / Grayscale",
    shortTitle: "Invert",
    description:
      "Dark mode, invert, sepia or grayscale. Text can stay selectable. Runs in this tab.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Apply",
    seoTitle: "Invert or Grayscale PDF Free — No Upload",
    seoDescription:
      "Dark mode, invert, sepia or grayscale a PDF online free. Text stays selectable. Runs in your browser — no upload.",
    seoHowTo: [
      "Choose the PDF.",
      "Pick dark mode, invert, sepia or grayscale.",
      "Download the recoloured PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "invert",
  },
  {
    id: "n-up",
    slug: "n-up",
    title: "N-up",
    shortTitle: "N-up",
    description:
      "Put 2, 4, or 9 pages on each sheet. Stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Make n-up",
    seoTitle: "N-up PDF Pages Free — No Upload",
    seoDescription:
      "Put 2, 4, or 9 PDF pages on one sheet online free. N-up in your browser — no upload.",
    seoHowTo: [
      "Choose the PDF.",
      "Pick 2, 4, or 9 pages per sheet.",
      "Download the n-up PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "nup",
  },
  {
    id: "alternate-mix",
    slug: "alternate-mix",
    title: "Alternate & Mix Pages",
    shortTitle: "Alternate & mix",
    description:
      "Interleave pages from two or more PDFs: fronts and backs from a duplex scan, or any files turn by turn. Stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: true,
    actionLabel: "Mix pages",
    seoTitle: "Alternate & Mix PDF Pages Free — Interleave, No Upload",
    seoDescription:
      "Interleave pages from two or more PDFs online free. Reverse the back sides of a duplex scan, take N pages per turn, handle unequal lengths. No upload.",
    seoHowTo: [
      "Add two or more PDFs. The list order is the turn order.",
      "Set pages per turn, tick Reverse for a file scanned back to front, and choose what happens when one file is shorter.",
      "Click Mix pages and download the interleaved PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "alternate-mix",
  },
  {
    id: "pdf-to-zip",
    slug: "pdf-to-zip",
    title: "PDF to ZIP",
    shortTitle: "PDF → ZIP",
    description:
      "Pack PDFs into one ZIP, or cut each one into single pages or parts first. Name the files with a pattern. Stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: true,
    actionLabel: "Create ZIP",
    seoTitle: "PDF to ZIP Free — Bundle or Split PDFs, No Upload",
    seoDescription:
      "Put PDFs in a ZIP online free, or split every PDF into single pages inside the ZIP. Name pattern, folders and compression level, all in your browser. No upload.",
    seoHowTo: [
      "Add the PDFs. Card order is the order inside the ZIP.",
      "Keep files whole, or cut them into single pages or parts. Set the name pattern, folder and compression.",
      "Click Create ZIP and download the archive.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-to-zip",
  },
  {
    id: "page-size",
    slug: "page-size",
    title: "Page Size",
    shortTitle: "Page size",
    description:
      "Fit or letterbox every page to A4 or Letter. Stays in this tab.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Resize pages",
    seoTitle: "Change PDF Page Size to A4 or Letter Free — No Upload",
    seoDescription:
      "Resize PDF pages to A4 or Letter online free. Fit or letterbox in your browser — no upload.",
    seoHowTo: [
      "Choose the PDF.",
      "Pick A4 or Letter, then fit or letterbox.",
      "Download the resized PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "page-size",
  },
  {
    id: "watermark-pdf",
    slug: "watermark-pdf",
    title: "Watermark PDF",
    shortTitle: "Watermark",
    description:
      "Stamp DRAFT or CONFIDENTIAL on your pages, once or tiled. Processing stays here.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Add watermark",
    seoTitle: "Watermark PDF Online Free — No Upload",
    seoDescription:
      "Add a text watermark to a PDF online free. Stamp DRAFT or CONFIDENTIAL in your browser — no upload.",
    seoHowTo: [
      "Choose the PDF to watermark.",
      "Type the stamp, set size, angle, colour and opacity, and place it once or tile it. The preview shows page 1.",
      "Download the watermarked PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "watermark",
  },
  {
    id: "page-numbers",
    slug: "page-numbers",
    title: "Page Numbers",
    shortTitle: "Page numbers",
    description:
      "Add page numbers to a PDF, or switch to Bates numbering across a whole set. The stamp runs in this tab.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: true,
    actionLabel: "Add page numbers",
    seoTitle: "Add Page Numbers to PDF Free — No Upload",
    seoDescription:
      "Add page numbers to a PDF online free. Number pages in your browser — no upload, no watermark.",
    seoHowTo: [
      "Choose the PDF that needs numbers.",
      "Pick where the numbers sit.",
      "Download the numbered PDF.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "page-numbers",
  },
  {
    id: "bates-numbering",
    slug: "bates-numbering",
    title: "Bates Numbering",
    shortTitle: "Bates numbering",
    description:
      "Stamp ABC000001-style Bates numbers that run on across every file you add. Real selectable text.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: true,
    actionLabel: "Apply Bates numbers",
    seoTitle: "Bates Numbering for PDF Free — No Upload",
    seoDescription:
      "Bates number PDFs online free. Prefix, padded counter and suffix that continue across files, as real text — in your browser, no upload.",
    seoHowTo: [
      "Add the PDFs in the order they should be numbered.",
      "Set the prefix, starting number, digits, suffix and where the stamp sits.",
      "Download the numbered PDFs. The counter runs on from one file to the next.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "bates-numbering",
  },
  {
    id: "repair-pdf",
    slug: "repair-pdf",
    title: "Repair PDF",
    shortTitle: "Repair PDF",
    description:
      "Fix a PDF that will not open, is cut short, or shows missing pages. Three rebuilds run in this tab and the one that recovers the most is kept.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Repair PDF",
    seoTitle: "Repair PDF Online Free — Fix Corrupted PDF, No Upload",
    seoDescription:
      "Repair a damaged or corrupted PDF free. Rebuilds broken indexes, truncated downloads and missing catalogs in your browser, and says what was wrong. No upload.",
    seoHowTo: [
      "Choose the PDF that will not open or looks broken. You can add several.",
      "Click Repair PDF. Three different rebuilds run in your browser and the best one is kept.",
      "Read what was wrong and how many pages came back, then download the repaired PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "none",
  },
  {
    id: "pdf-to-pdfa",
    slug: "pdf-to-pdfa",
    title: "PDF to PDF/A",
    shortTitle: "PDF/A",
    description:
      "Make an archive-ready PDF/A-1b, 2b or 3b. Fonts are embedded, colours tagged and scripts removed, in this tab.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to PDF/A",
    seoTitle: "PDF to PDF/A Converter Online Free — No Upload",
    seoDescription:
      "Convert PDF to PDF/A-1b, PDF/A-2b or PDF/A-3b free, many files at once. Fonts embedded, veraPDF-valid output, made in your browser. No upload, no sign-up.",
    seoHowTo: [
      "Choose one or more PDFs. They stay on your device.",
      "Pick PDF/A-2b (most portals), 1b (strict, older systems) or 3b (keeps attachments). Click Convert to PDF/A.",
      "Download the archive copies. Each one says what was changed to make it conform.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "pdfa",
  },
  {
    id: "flatten-pdf",
    slug: "flatten-pdf",
    title: "Flatten PDF",
    shortTitle: "Flatten",
    description:
      "Burn form fields into the page, or turn every page into a picture. Strip scripts, attachments and metadata. Runs in this tab.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Flatten PDF",
    seoTitle: "Flatten PDF Online Free — No Upload",
    seoDescription:
      "Flatten a PDF online free: lock form fields, or rasterise pages at 96 to 400 DPI and strip metadata, scripts and attachments. In your browser — no upload.",
    seoHowTo: [
      "Choose the PDF to flatten.",
      "Pick form flatten or a full rasterise, and what to strip. Click Flatten PDF.",
      "Download the flattened PDF.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "flatten",
  },
  {
    id: "ocr-pdf",
    slug: "ocr-pdf",
    title: "OCR PDF",
    shortTitle: "OCR PDF",
    description:
      "Make a scanned PDF searchable. Hindi keeps its letters. Tesseract runs in this tab. Slow on long scans.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Make searchable",
    seoTitle: "OCR PDF Online Free — Searchable Scans, No Upload",
    seoDescription:
      "OCR PDFs online free, many at once. Make scanned pages searchable, including Hindi. Runs in your browser — no upload, no Premium.",
    seoHowTo: [
      "Choose one scanned PDF or a whole batch.",
      "Pick the language. Optionally keep a text file too.",
      "Download the searchable PDF. Original pages stay as images with invisible words on top.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "ocr",
  },
  {
    id: "strip-metadata",
    slug: "strip-metadata",
    title: "Strip Metadata",
    shortTitle: "Strip metadata",
    description:
      "Remove author, titles, and hidden properties from a PDF. Stays on this device.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Strip metadata",
    seoTitle: "Remove PDF Metadata Free — No Upload",
    seoDescription:
      "Strip PDF metadata online free. Remove author and hidden properties in your browser — no upload.",
    seoHowTo: [
      "Choose the PDF to clean.",
      "Click Strip metadata.",
      "Download the cleaned PDF.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "none",
  },
  {
    id: "edit-metadata",
    slug: "edit-metadata",
    title: "Edit Metadata",
    shortTitle: "Edit metadata",
    description:
      "See and change a PDF's title, author, dates, custom properties and XMP. Or strip it all. Stays on this device.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Save metadata",
    seoTitle: "Edit PDF Metadata Free — No Upload",
    seoDescription:
      "Edit PDF metadata online free: title, author, subject, keywords, dates, custom properties and XMP. Runs in your browser — no upload.",
    seoHowTo: [
      "Choose the PDF. Its current properties fill in below.",
      "Edit or clear any field, add custom properties, or press Strip everything.",
      "Download the PDF. The Info dictionary and XMP packet are kept in agreement.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "metadata",
  },
  {
    id: "translate-pdf",
    slug: "translate-pdf",
    title: "Translate PDF",
    shortTitle: "Translate",
    description:
      "Translate a PDF into 24 languages and keep its layout: the words change, the pictures, tables and colours stay. Gemini does the translating.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Translate PDF",
    seoTitle: "Translate PDF Free — Keep the Layout, 24 Languages",
    seoDescription:
      "Translate PDF free into Spanish, French, German, Hindi and 20 more languages, keeping layout, tables and pictures. Only the text goes to Google Gemini.",
    seoHowTo: [
      "Drop one or more PDFs into the workspace. The file stays on your device.",
      "Pick the language. The text is sent to Google Gemini through our server, or straight from your browser with your own key.",
      "Click Translate PDF and download the translated copy, laid out like the original.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "translate",
  },
  {
    id: "summarize-pdf",
    slug: "summarize-pdf",
    title: "Summarize PDF",
    shortTitle: "Summarize",
    description:
      "Get a short, standard or detailed summary of a PDF, with the page each point comes from. Every figure is checked against the PDF. Gemini writes it.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Summarize PDF",
    seoTitle: "Summarize PDF Free — AI Summary With Page Numbers",
    seoDescription:
      "Summarize PDF free with AI: key points with page numbers, section by section, in 25 languages. Each figure is checked against the PDF. The file stays local.",
    seoHowTo: [
      "Drop one or more PDFs into the workspace. The file stays on your device; scans are read with OCR.",
      "Pick the length and language. The page text goes to Google Gemini through our server, or straight from your browser with your own key.",
      "Read the summary, copy it or save it as Markdown. Any figure the PDF does not show is marked.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "summarize",
  },
  {
    id: "ask-pdf",
    slug: "ask-pdf",
    title: "Ask PDF",
    shortTitle: "Ask PDF",
    description:
      "Chat with up to 10 PDFs. The files stay here; their extracted text and your chat are sent to Google Gemini, through our server or straight from your browser with your own key.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Ask",
    seoTitle: "Chat With PDFs Free — The File Is Never Uploaded",
    seoDescription:
      "Ask follow-up questions about up to 10 PDFs. The PDF files are never uploaded; text is read in your browser.",
    seoHowTo: [
      "Choose up to 10 PDFs with selectable text.",
      "Ask a question, then follow-ups. The extracted text and your chat go to Google Gemini, via our server or with your own key straight from your browser.",
      "Read the answers and save the chat. The PDF files themselves were never uploaded.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "ask",
  },
  {
    id: "word-to-pdf",
    slug: "word-to-pdf",
    title: "Word to PDF",
    shortTitle: "Word → PDF",
    description:
      "Turn a .docx into a PDF in this tab. Layout is good enough, not Acrobat.",
    accept:
      ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "Word to PDF Converter Free — No Upload",
    seoDescription:
      "Convert Word to PDF online free in your browser. No upload. Layout is simple and private.",
    seoHowTo: [
      "Choose one or more .docx files.",
      "Click Create PDF. Conversion runs locally.",
      "Download the PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "none",
  },
  {
    id: "excel-to-pdf",
    slug: "excel-to-pdf",
    title: "Excel to PDF",
    shortTitle: "Excel → PDF",
    description:
      "Turn a spreadsheet into a simple PDF table. Runs on this device.",
    accept:
      ".xlsx,.xls,.xlsm,.xlsb,.ods,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.ms-excel.sheet.macroenabled.12,application/vnd.ms-excel.sheet.binary.macroenabled.12,application/vnd.oasis.opendocument.spreadsheet",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "Excel to PDF Converter Free — No Upload",
    seoDescription:
      "Convert Excel to PDF online free in your browser. Spreadsheet stays on your device.",
    seoHowTo: [
      "Choose one or more spreadsheet files.",
      "Click Create PDF to draw a simple table locally.",
      "Download the PDF.",
    ],
    showInNav: false,
    kind: "pdf",
    ui: "excel-to-pdf",
  },
  {
    id: "pptx-to-pdf",
    slug: "pptx-to-pdf",
    title: "PowerPoint to PDF",
    shortTitle: "PPTX → PDF",
    description:
      "Turn slides into a PDF, one page per slide. Shapes, pictures and backgrounds are drawn; text stays selectable. Stays in this tab.",
    accept:
      ".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "PowerPoint to PDF Converter Free — No Upload",
    seoDescription:
      "Convert PPTX to PDF online free. Slides stay in your browser — no upload.",
    seoHowTo: [
      "Choose one or more .pptx files.",
      "Click Create PDF. Each slide becomes a page with its shapes, pictures and real text.",
      "Download the PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pptx-to-pdf",
  },
  {
    id: "markdown-to-pdf",
    slug: "markdown-to-pdf",
    title: "Markdown to PDF",
    shortTitle: "Markdown → PDF",
    description:
      "Turn .md files or pasted Markdown into a PDF. Tables, code, checklists and math, all in this tab.",
    accept: ".md,.markdown,text/markdown,text/plain",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "Markdown to PDF Converter Online, Free (MD to PDF)",
    seoDescription:
      "Convert Markdown to PDF online, free. Add .md files or paste text. Tables, code, checklists, LaTeX math and a table of contents. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more .md files, or paste your Markdown.",
      "Pick the paper, font and margins, then click Create PDF.",
      "Download the PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "md-to-pdf",
  },
  {
    id: "csv-to-pdf",
    slug: "csv-to-pdf",
    title: "CSV to PDF",
    shortTitle: "CSV → PDF",
    description:
      "Turn a CSV into a PDF table. Sort, search and hide columns first. Stays in this tab.",
    accept: ".csv,text/csv,text/plain",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "CSV to PDF Converter Free — No Upload",
    seoDescription:
      "Convert a CSV to a PDF table online free. The file stays in your browser — no upload.",
    seoHowTo: [
      "Choose a CSV file.",
      "Sort or search the preview, then click Create PDF.",
      "Download the PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "csv-to-pdf",
  },
  {
    id: "html-to-pdf",
    slug: "html-to-pdf",
    title: "HTML to PDF",
    shortTitle: "HTML → PDF",
    description:
      "Turn a local HTML file into a PDF. Text and headings stay. Scripts do not run.",
    accept: ".html,.htm,text/html",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "HTML to PDF Converter Free — No Upload",
    seoDescription:
      "Convert a local HTML file to PDF online free. The file stays in your browser — no upload.",
    seoHowTo: [
      "Choose an .html file from this device.",
      "Click Create PDF. The page is read locally.",
      "Download the PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "html-to-pdf",
  },
  {
    id: "epub-to-pdf",
    slug: "epub-to-pdf",
    title: "EPUB to PDF",
    shortTitle: "EPUB → PDF",
    description:
      "Turn an e-book into a PDF to print or mark up. Keeps its chapters as bookmarks, its pictures, styles and inner links.",
    accept: ".epub,application/epub+zip",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "EPUB to PDF Converter Free — Bookmarks Kept, No Upload",
    seoDescription:
      "Convert EPUB e-books to PDF free. Pick the paper, typeface and text size; chapters become bookmarks and links keep working. No upload, no sign-up.",
    seoHowTo: [
      "Choose one or more .epub files from this device.",
      "Pick the paper, margins, typeface and text size.",
      "Click Create PDF and download it.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "epub-to-pdf",
  },
  {
    id: "scan-to-pdf",
    slug: "scan-to-pdf",
    title: "Scan to PDF",
    shortTitle: "Scan to PDF",
    description:
      "Snap a page with the camera, or drop a photo. The PDF stays in this tab.",
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: true,
    ordered: true,
    actionLabel: "Make PDF",
    seoTitle: "Scan Document to PDF Free — No Upload",
    seoDescription:
      "Scan a document to PDF online free. Use the camera or a photo. Nothing is uploaded.",
    seoHowTo: [
      "Allow the camera, or drop a photo of the page.",
      "Capture each page you need.",
      "Download the PDF.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "scan",
  },
  {
    id: "heic-to-jpg",
    slug: "heic-to-jpg",
    title: "HEIC to JPG",
    shortTitle: "HEIC → JPG",
    description:
      "Convert iPhone HEIC photos to JPG in your browser. No upload, no account.",
    accept: ".heic,.heif,.jpg,.jpeg,image/heic,image/heif,image/jpeg",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to JPG",
    seoTitle: "HEIC to JPG Converter Free — No Upload",
    seoDescription:
      "Convert HEIC to JPG online free without uploading. iPhone photos stay on your device — unlimited, no watermark.",
    seoHowTo: [
      "Add one or more HEIC or HEIF photos from your iPhone.",
      "Click Convert to JPG — conversion runs in this tab.",
      "Download the JPG files.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "heic-to-pdf",
    slug: "heic-to-pdf",
    title: "HEIC to PDF",
    shortTitle: "HEIC → PDF",
    description:
      "Turn iPhone HEIC photos into a PDF for forms and email. Stays on this device.",
    accept: ".heic,.heif,.jpg,.jpeg,image/heic,image/heif,image/jpeg",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "HEIC to PDF Converter Free — No Upload",
    seoDescription:
      "Convert HEIC to PDF online free for forms and email. iPhone photos never leave your browser.",
    seoHowTo: [
      "Add HEIC photos you want in a PDF.",
      "Click Create PDF to build the document locally.",
      "Download the PDF for forms or email.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-pdf",
  },
  {
    id: "compress-image",
    slug: "compress-image",
    title: "Compress Image",
    shortTitle: "Compress",
    description:
      "Shrink JPG, PNG, and WebP for email, WhatsApp, or web. Private and free.",
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: true,
    ordered: false,
    actionLabel: "Compress images",
    seoTitle: "Compress Image Online Free — No Upload",
    seoDescription:
      "Compress image online free for email, WhatsApp, or web. Shrink JPG, PNG, and WebP in your browser — no upload, no watermark.",
    seoHowTo: [
      "Choose JPG, PNG, or WebP images to shrink.",
      "Click Compress images — work stays on this device.",
      "Download the compressed files.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "resize-image",
    slug: "resize-image",
    title: "Resize Image",
    shortTitle: "Resize",
    description:
      "Scale JPG, PNG, or WebP to a max edge for forms, email, or web. Private.",
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: true,
    ordered: false,
    actionLabel: "Resize images",
    seoTitle: "Resize Image Online Free — No Upload",
    seoDescription:
      "Resize image online free by max edge. Scale JPG, PNG, or WebP in your browser — no upload, no watermark.",
    seoHowTo: [
      "Choose the images to resize.",
      "Pick a max edge size (or enter a custom pixel value).",
      "Download the resized images.",
    ],
    showInNav: true,
    kind: "image",
    ui: "resize",
  },
  {
    id: "webp-to-jpg",
    slug: "webp-to-jpg",
    title: "WebP to JPG",
    shortTitle: "WebP → JPG",
    description:
      "Convert WebP images to JPG so older apps and forms accept them.",
    accept: "image/webp,.webp",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to JPG",
    seoTitle: "WebP to JPG Converter Free — No Upload",
    seoDescription:
      "Convert WebP to JPG online free. Make WebP images work in older apps and forms — no upload, no watermark.",
    seoHowTo: [
      "Add one or more WebP images.",
      "Click Convert to JPG.",
      "Download the JPG files.",
    ],
    showInNav: false,
    kind: "image",
    ui: "none",
  },
  {
    id: "png-to-jpg",
    slug: "png-to-jpg",
    title: "PNG to JPG",
    shortTitle: "PNG → JPG",
    description:
      "Convert PNG images to JPG for smaller files and wider app support.",
    accept: "image/png,.png",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to JPG",
    seoTitle: "PNG to JPG Converter Free — No Upload",
    seoDescription:
      "Convert PNG to JPG online free for smaller files and wider support. Runs in your browser — no upload.",
    seoHowTo: [
      "Add PNG images to convert.",
      "Click Convert to JPG.",
      "Download the JPG files.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "jpg-to-png",
    slug: "jpg-to-png",
    title: "JPG to PNG",
    shortTitle: "JPG → PNG",
    description:
      "Convert JPG images to PNG when you need lossless pixels or transparency later.",
    accept: "image/jpeg,.jpg,.jpeg",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to PNG",
    seoTitle: "JPG to PNG Converter Free — No Upload",
    seoDescription:
      "Convert JPG to PNG online free. Keep lossless pixels for editing — no upload, no watermark.",
    seoHowTo: [
      "Add JPG or JPEG images.",
      "Click Convert to PNG.",
      "Download the PNG files.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "jpg-to-webp",
    slug: "jpg-to-webp",
    title: "JPG to WebP",
    shortTitle: "JPG → WebP",
    description:
      "Turn a JPG or PNG into WebP in this tab. Smaller files for the web.",
    accept: "image/jpeg,image/png,.jpg,.jpeg,.png",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to WebP",
    seoTitle: "JPG to WebP Converter Free — No Upload",
    seoDescription:
      "Convert JPG or PNG to WebP in your browser. No upload. Smaller files for pages and chats.",
    seoHowTo: [
      "Add JPG or PNG images.",
      "Click Convert to WebP.",
      "Download the WebP files.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "crop-image",
    slug: "crop-image",
    title: "Crop Image",
    shortTitle: "Crop",
    description:
      "Drag a box on the photo. The rest stays in this tab and never uploads.",
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: false,
    ordered: false,
    actionLabel: "Crop image",
    seoTitle: "Crop Image Online Free — No Upload",
    seoDescription:
      "Crop a JPG, PNG, or WebP in your browser. No upload. Download the cut photo.",
    seoHowTo: [
      "Add a photo.",
      "Drag the crop box.",
      "Click Crop image and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-crop",
  },
  {
    id: "rotate-image",
    slug: "rotate-image",
    title: "Rotate Image",
    shortTitle: "Rotate",
    description:
      "Turn a photo 90 degrees or flip it. The file stays in this tab.",
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: true,
    ordered: false,
    actionLabel: "Rotate images",
    seoTitle: "Rotate Image Online Free — No Upload",
    seoDescription:
      "Rotate or flip JPG, PNG, or WebP in your browser. No upload. Download the turned photos.",
    seoHowTo: [
      "Add photos.",
      "Pick a turn or flip.",
      "Click Rotate images and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-turn",
  },
  {
    id: "compress-to-size",
    slug: "compress-to-size",
    title: "Compress Image to Size",
    shortTitle: "To size",
    description:
      "Shrink a photo to 50, 100, 200, or 500 KB for a form. Nothing leaves this tab.",
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: true,
    ordered: false,
    actionLabel: "Compress to size",
    seoTitle: "Compress Image to 100KB or 200KB — No Upload",
    seoDescription:
      "Compress a photo to a KB target in your browser. Hit 50, 100, 200, or 500 KB. No upload.",
    seoHowTo: [
      "Add photos.",
      "Pick a KB target.",
      "Click Compress to size and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "target-kb",
  },
  {
    id: "batch-image-studio",
    slug: "batch-image-studio",
    title: "Batch Image Studio",
    shortTitle: "Batch images",
    description: "Resize, compress, convert and rename images in bulk. Download individual files or one ZIP.",
    accept: ANY_IMAGE,
    multiple: true,
    ordered: true,
    actionLabel: "Process images",
    seoTitle: "Batch Image Studio — Resize, Compress and Convert Images",
    seoDescription: "Bulk resize, compress, rename and convert photos to JPG, PNG or WebP. Download a ZIP with no upload or sign-up.",
    seoHowTo: ["Add your images and arrange them in order.", "Choose the longest side, format and quality. Enter a shared name to number the files.", "Process the images and download them individually or together as a ZIP."],
    showInNav: true,
    kind: "image",
    ui: "image-batch",
  },
  {
    id: "resume-builder",
    slug: "resume-builder",
    title: "Resume Builder",
    shortTitle: "Resume Builder",
    description: "Build an ATS-friendly resume or CV with a live preview and download a searchable PDF.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Download PDF",
    seoTitle: "Free ATS-Friendly Resume Builder — Download a PDF",
    seoDescription: "Create a single-column resume with a live preview, editable sections and selectable PDF text. No account or upload required.",
    seoHowTo: ["Enter your details, import RenderCV YAML or start with the example.", "Add your experience, education, skills and projects. Choose a template and paper size.", "Check the preview and download your resume as a PDF."],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "image-to-text",
    slug: "image-to-text",
    title: "Image to Text",
    shortTitle: "Image to Text",
    description: "Extract editable text from a photo or pasted screenshot with OCR. Copy it or save a TXT file.",
    accept: ANY_PHOTO,
    multiple: false,
    ordered: false,
    actionLabel: "Extract text",
    seoTitle: "Free Image to Text — No Upload",
    seoDescription: "Extract editable text from a photo or pasted screenshot with OCR. Copy it or save a TXT file. Processing stays in your browser.",
    seoHowTo: ["Choose the language, then drop or paste an image.", "Click Extract text and correct any recognition errors.", "Copy the text or download a TXT file."],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "image-to-excel",
    slug: "image-to-excel",
    title: "Image to Excel",
    shortTitle: "Image to Excel",
    description: "Use OCR to convert a table screenshot or photo to XLSX. Adjust columns and edit cells before exporting.",
    accept: ANY_PHOTO,
    multiple: false,
    ordered: false,
    actionLabel: "Extract table",
    seoTitle: "Free Image to Excel — No Upload",
    seoDescription: "Use OCR to convert a table screenshot or photo to XLSX. Adjust columns and edit cells before exporting. Processing stays in your browser.",
    seoHowTo: ["Choose the table language and add a screenshot or photo.", "Extract the table and adjust the blue column dividers.", "Check the cells and download an Excel workbook."],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "signature-generator",
    slug: "signature-generator",
    title: "Signature Generator",
    shortTitle: "Signature Generator",
    description: "Draw, type or clean up a photo of your signature. Download a transparent PNG without opening a PDF.",
    accept: "",
    multiple: false,
    ordered: false,
    actionLabel: "Download PNG",
    seoTitle: "Free Signature Generator — No Upload",
    seoDescription: "Draw, type or clean up a photo of your signature. Download a transparent PNG without opening a PDF. Processing stays in your browser.",
    seoHowTo: ["Draw with a finger or mouse, type your name or open a signature photo.", "Choose an ink color and review the transparent preview.", "Download the PNG and insert it into your document."],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "passport-photo",
    slug: "passport-photo",
    title: "Passport Photo Maker",
    shortTitle: "Passport photo",
    description: "Crop passport and ID photos, replace backgrounds and print exact-size sheets.",
    accept: ANY_PHOTO,
    multiple: false,
    ordered: false,
    actionLabel: "Make photo",
    seoTitle: "Passport Photo Maker — ID Photos & Printable Sheets",
    seoDescription: "Crop an ID photo to size in your browser. Download a JPG or a print sheet for 4 × 6, A4 or US Letter paper.",
    seoHowTo: [
      "Choose the preset that matches your application and review its rules.",
      "Choose a portrait, then zoom and position the face.",
      "Download the JPG or print a PDF sheet at actual size.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "exam-photo",
    slug: "exam-photo",
    title: "Exam Photo & Signature Resizer",
    shortTitle: "Exam photo",
    description:
      "Resize photo and signature for SSC, UPSC, NEET, JEE, IBPS and more. Exact pixels and KB, checked before you download.",
    accept: "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp",
    multiple: false,
    ordered: false,
    actionLabel: "Make photo",
    seoTitle: "Exam Photo & Signature Resizer — SSC, UPSC, NEET, JEE",
    seoDescription:
      "Resize photo and signature to the exact pixels and KB your exam form asks for. Presets for SSC, UPSC, NEET, JEE, CUET, IBPS, SBI, RRB and PAN. No upload.",
    seoHowTo: [
      "Pick your exam or form; its photo and signature rules load.",
      "Add your photo and signature. Drag and zoom to frame the photo.",
      "Check the green ticks for size, pixels and format, then download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "remove-photo-metadata",
    slug: "remove-photo-metadata",
    title: "Remove Photo Metadata",
    shortTitle: "Clean photo info",
    description:
      "See the location, camera and dates hidden in a photo, then remove them without touching the picture.",
    accept: "image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif",
    multiple: true,
    ordered: false,
    actionLabel: "Remove hidden info",
    seoTitle: "Remove EXIF and GPS From Photos Free — No Upload",
    seoDescription:
      "See and remove GPS location, camera details and dates from JPG, PNG, WebP and HEIC photos. The picture stays untouched. Nothing is uploaded.",
    seoHowTo: [
      "Add your photos. What is hidden in each one is listed.",
      "Click Remove hidden info.",
      "Download the clean copies.",
    ],
    showInNav: true,
    kind: "image",
    ui: "photo-metadata",
  },
  {
    id: "redact-image",
    slug: "redact-image",
    title: "Hide Parts of an Image",
    shortTitle: "Blur or black out",
    description:
      "Black out, pixelate or blur names, faces and numbers in a screenshot or photo. The original pixels are gone from the saved file.",
    accept: ANY_PHOTO,
    multiple: false,
    ordered: false,
    actionLabel: "Hide and save",
    seoTitle: "Blur or Black Out Part of an Image Free — No Upload",
    seoDescription:
      "Hide faces, names, card numbers and addresses in screenshots and photos. Black box, pixelate or blur, done on your device.",
    seoHowTo: [
      "Add a photo or screenshot.",
      "Drag a box over each thing to hide, and pick black, pixelate or blur.",
      "Click Hide and save, then download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-redact",
  },
  {
    id: "watermark-image",
    slug: "watermark-image",
    title: "Watermark Images",
    shortTitle: "Watermark photos",
    description:
      "Put your name or brand across photos, one spot or repeated over the whole picture. Works on a whole batch.",
    accept: ANY_PHOTO,
    multiple: true,
    ordered: false,
    actionLabel: "Add watermark",
    seoTitle: "Add Watermark to Photos Free, in Bulk — No Upload",
    seoDescription:
      "Add a text watermark to one photo or a whole batch. Choose the place, size, colour and strength. Photos stay on your device.",
    seoHowTo: [
      "Add your photos.",
      "Type your text and set its place, size and strength.",
      "Click Add watermark and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-watermark",
  },
  {
    id: "join-images",
    slug: "join-images",
    title: "Join Images",
    shortTitle: "Join photos",
    description:
      "Put pictures side by side, stacked, or in a grid, and save them as one image.",
    accept: ANY_IMAGE,
    multiple: true,
    ordered: true,
    actionLabel: "Join images",
    seoTitle: "Join Images Into One Free — No Upload",
    seoDescription:
      "Combine photos or screenshots into one picture: stacked, side by side or in a grid. Set the gap and colour. No upload.",
    seoHowTo: [
      "Add two or more pictures and put them in order.",
      "Choose stacked, side by side or grid.",
      "Click Join images and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-join",
  },
  {
    id: "split-image",
    slug: "split-image",
    title: "Split Image",
    shortTitle: "Split photo",
    description:
      "Cut a picture into equal tiles, like a 3 × 3 grid for an Instagram profile.",
    accept: ANY_PHOTO,
    multiple: true,
    ordered: false,
    actionLabel: "Split image",
    seoTitle: "Split Image Into Grid Tiles Free — No Upload",
    seoDescription:
      "Cut an image into rows and columns, such as a 3 x 3 Instagram grid or a long screenshot into parts. Runs in your browser.",
    seoHowTo: [
      "Add a picture.",
      "Choose how many rows and columns.",
      "Click Split image and download the tiles.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-split",
  },
  {
    id: "remove-white-background",
    slug: "remove-white-background",
    title: "Remove White Background",
    shortTitle: "White → clear",
    description:
      "Make a white or plain background see-through on a logo, signature or product shot.",
    accept: ANY_PHOTO,
    multiple: true,
    ordered: false,
    actionLabel: "Remove background",
    seoTitle: "Remove White Background From Image Free — No Upload",
    seoDescription:
      "Turn a white or plain background transparent for logos, signatures and stamps. Adjust the tolerance, trim the edges, save a PNG. No upload.",
    seoHowTo: [
      "Add a logo, signature or product shot.",
      "Adjust the tolerance until the background is gone in the preview.",
      "Click Remove background and download the PNG.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-cutout",
  },
  {
    id: "photo-editor",
    slug: "photo-editor",
    title: "Photo Editor",
    shortTitle: "Edit photos",
    description: "Crop, adjust light and color, draw or add text and image layers.",
    accept: ANY_PHOTO,
    multiple: true,
    ordered: false,
    actionLabel: "Save photo",
    seoTitle: "Free Online Photo Editor — No Upload",
    seoDescription: "Edit photos privately in your browser. Compare edits side by side, adjust light and color, add fade or a vignette, then save as PNG, JPG or WebP.",
    seoHowTo: [
      "Choose one or more pictures.",
      "Adjust the photo, draw on the preview or add text and image layers.",
      "Pick an output format, click Save photo and download the result.",
    ],
    showInNav: true,
    kind: "image",
    ui: "photo-editor",
  },
  {
    id: "screenshot-studio",
    slug: "screenshot-studio",
    title: "Screenshot Studio",
    shortTitle: "Frame screenshots",
    description: "Frame screenshots in a phone, tablet, laptop or desktop and add annotations.",
    accept: ANY_PHOTO,
    multiple: true,
    ordered: false,
    actionLabel: "Frame screenshot",
    seoTitle: "Screenshot Studio — Frame Screenshots Online Free",
    seoDescription: "Give screenshots a light or dark window frame, custom background and shadow. Save a PNG without uploading anything.",
    seoHowTo: [
      "Choose one or more screenshots.",
      "Pick a PNG size and frame. Add a photo, gradient or transparent background, then annotate the preview.",
      "Click Frame screenshot and save the PNG.",
    ],
    showInNav: true,
    kind: "image",
    ui: "screenshot-studio",
  },
  {
    id: "round-image",
    slug: "round-image",
    title: "Round Image Corners",
    shortTitle: "Circle or rounded",
    description:
      "Crop a photo to a circle or round its corners, with a see-through background.",
    accept: ANY_PHOTO,
    multiple: true,
    ordered: false,
    actionLabel: "Round image",
    seoTitle: "Circle Crop and Round Image Corners Free — No Upload",
    seoDescription:
      "Crop a photo to a circle for a profile picture, or round its corners. Saves a transparent PNG on your device.",
    seoHowTo: [
      "Add your pictures.",
      "Choose a circle or rounded corners.",
      "Click Round image and download the PNG.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-round",
  },
  {
    id: "social-image",
    slug: "social-image",
    title: "Resize for Social Media",
    shortTitle: "Social sizes",
    description:
      "Fit a photo to Instagram, YouTube, LinkedIn and X sizes, or to a link preview, with no part stretched.",
    accept: ANY_PHOTO,
    multiple: true,
    ordered: false,
    actionLabel: "Make image",
    seoTitle: "Resize Image for Instagram, YouTube, LinkedIn Free",
    seoDescription:
      "Make a photo the right size for Instagram posts and stories, YouTube thumbnails, LinkedIn, X and link previews. Crop or fit with a blurred border.",
    seoHowTo: [
      "Add your photos.",
      "Pick where you will post them.",
      "Choose fill or fit, then click Make image.",
    ],
    showInNav: true,
    kind: "image",
    ui: "social",
  },
  {
    id: "convert-image",
    slug: "convert-image",
    title: "Image Converter",
    shortTitle: "Convert images",
    description:
      "Open almost any picture, including HEIC, AVIF and SVG, and save it as JPG, PNG or WebP.",
    accept: ANY_IMAGE,
    multiple: true,
    ordered: false,
    actionLabel: "Convert images",
    seoTitle: "Image Converter — HEIC, AVIF, WebP to JPG or PNG Free",
    seoDescription:
      "Convert HEIC, AVIF, WebP, GIF, BMP, SVG, JPG and PNG images to JPG, PNG or WebP in bulk. Runs in your browser, no upload.",
    seoHowTo: [
      "Add your pictures. Mixed formats are fine.",
      "Pick JPG, PNG or WebP.",
      "Click Convert images and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-convert",
  },
  {
    id: "webp-to-png",
    slug: "webp-to-png",
    title: "WebP to PNG",
    shortTitle: "WebP → PNG",
    description:
      "Turn WebP pictures into PNG. See-through areas stay see-through.",
    accept: "image/webp,.webp",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to PNG",
    seoTitle: "WebP to PNG Converter Free — No Upload",
    seoDescription:
      "Convert WebP to PNG in bulk and keep transparency. Runs in your browser, so no image is uploaded.",
    seoHowTo: [
      "Add WebP images.",
      "Click Convert to PNG.",
      "Download the PNGs.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "png-to-webp",
    slug: "png-to-webp",
    title: "PNG to WebP",
    shortTitle: "PNG → WebP",
    description:
      "Turn PNG pictures into much smaller WebP files for the web.",
    accept: "image/png,.png",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to WebP",
    seoTitle: "PNG to WebP Converter Free — No Upload",
    seoDescription:
      "Convert PNG to WebP in bulk and keep transparency. Smaller files for websites, made on your device.",
    seoHowTo: [
      "Add PNG images.",
      "Click Convert to WebP.",
      "Download the WebP files.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "avif-to-jpg",
    slug: "avif-to-jpg",
    title: "AVIF to JPG",
    shortTitle: "AVIF → JPG",
    description:
      "Turn AVIF pictures into JPGs that every app and form can open.",
    accept: "image/avif,.avif",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to JPG",
    seoTitle: "AVIF to JPG Converter Free — No Upload",
    seoDescription:
      "Convert AVIF to JPG in bulk. Open AVIF images anywhere, with nothing uploaded.",
    seoHowTo: [
      "Add AVIF images.",
      "Click Convert to JPG.",
      "Download the JPGs.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "svg-to-png",
    slug: "svg-to-png",
    title: "SVG to PNG",
    shortTitle: "SVG → PNG",
    description:
      "Turn an SVG logo or icon into a sharp PNG at any size.",
    accept: "image/svg+xml,.svg",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to PNG",
    seoTitle: "SVG to PNG Converter, Any Size — No Upload",
    seoDescription:
      "Convert SVG to a sharp transparent PNG at 1x, 2x, 4x or an exact width. Runs in your browser, no upload.",
    seoHowTo: [
      "Add SVG files.",
      "Pick a scale or type a width.",
      "Click Convert to PNG and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "svg-png",
  },
  {
    id: "make-gif",
    slug: "make-gif",
    title: "Make a GIF",
    shortTitle: "Images → GIF",
    description:
      "Turn a set of pictures into an animated GIF. Set the speed, size and loop.",
    accept: ANY_IMAGE,
    multiple: true,
    ordered: true,
    actionLabel: "Make GIF",
    seoTitle: "GIF Maker From Images Free — No Upload, No Watermark",
    seoDescription:
      "Make an animated GIF from photos or screenshots. Set the speed, width and looping. No watermark, nothing uploaded.",
    seoHowTo: [
      "Add your pictures and put them in order.",
      "Set the time per picture and the width.",
      "Click Make GIF and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "gif",
  },
  {
    id: "favicon-generator",
    slug: "favicon-generator",
    title: "Favicon Generator",
    shortTitle: "Logo → favicon",
    description:
      "Turn a logo into favicon.ico and every icon size a website needs, with the HTML to paste.",
    accept: "image/png,image/jpeg,image/webp,image/svg+xml,.png,.jpg,.jpeg,.webp,.svg",
    multiple: false,
    ordered: false,
    actionLabel: "Make favicon",
    seoTitle: "Favicon Generator: ICO, PNG and Apple Icon — No Upload",
    seoDescription:
      "Make favicon.ico, PNG icons, an Apple touch icon and a web manifest from one logo. Runs in your browser.",
    seoHowTo: [
      "Add a square logo, at least 512 pixels wide or an SVG.",
      "Click Make favicon.",
      "Download the ZIP and paste the HTML into your site.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "delete-pages",
    slug: "delete-pages",
    title: "Delete PDF Pages",
    shortTitle: "Delete pages",
    description:
      "Click the pages you do not want and save the PDF without them.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Delete pages",
    seoTitle: "Delete Pages From PDF Free — No Upload",
    seoDescription:
      "Remove pages from a PDF by clicking them. Deleted pages are really gone from the file. Nothing is uploaded.",
    seoHowTo: [
      "Choose a PDF.",
      "Click the pages to delete.",
      "Click Delete pages and download.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "delete-pages",
  },
  {
    id: "pdf-booklet",
    slug: "pdf-booklet",
    title: "PDF to Booklet",
    shortTitle: "Booklet",
    description:
      "Put pages in booklet order, two to a side, ready to print on both sides, fold and staple.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Make booklet",
    seoTitle: "PDF Booklet Maker Free — No Upload",
    seoDescription:
      "Arrange PDF pages for booklet printing. Print on both sides, fold in half and staple. Set paper size, gutter and binding side.",
    seoHowTo: [
      "Choose a PDF.",
      "Pick the paper size and the side it opens from.",
      "Click Make booklet, print on both sides, then fold.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "booklet",
  },
  {
    id: "pdf-margins",
    slug: "pdf-margins",
    title: "Add PDF Margins",
    shortTitle: "Margins",
    description:
      "Add white space around PDF pages for printing, binding or notes.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Add margins",
    seoTitle: "Add Margins to PDF Free — No Upload",
    seoDescription:
      "Add space to any side of PDF pages, for binding, printing or notes. Make the page bigger or shrink the content. No upload.",
    seoHowTo: [
      "Choose your PDFs.",
      "Set the space for each side.",
      "Click Add margins and download.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "margins",
  },
  {
    id: "change-pdf-password",
    slug: "change-pdf-password",
    title: "Change PDF Password",
    shortTitle: "New password",
    description:
      "Swap the password on a PDF for a new one, in one step.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Change password",
    seoTitle: "Change PDF Password Free — No Upload",
    seoDescription:
      "Replace a PDF's password with a new one in one step. The file is locked again with AES-256 on your device.",
    seoHowTo: [
      "Choose the locked PDF.",
      "Type the current password, then the new one twice.",
      "Click Change password and download.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "change-password",
  },
  {
    id: "extract-attachments",
    slug: "extract-attachments",
    title: "Extract PDF Attachments",
    shortTitle: "Attachments",
    description:
      "Save the files that are attached inside a PDF, such as invoices' XML or spreadsheets.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Get attachments",
    seoTitle: "Extract Attachments From PDF Free — No Upload",
    seoDescription:
      "Save every file embedded in a PDF: spreadsheets, invoice XML, images and documents. Runs in your browser.",
    seoHowTo: [
      "Choose a PDF.",
      "Click Get attachments.",
      "Download the files one by one or as a ZIP.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "none",
  },
  {
    id: "pdf-to-tiff",
    slug: "pdf-to-tiff",
    title: "PDF to TIFF",
    shortTitle: "PDF → TIFF",
    description:
      "Turn a PDF into one TIFF with every page inside, for archives, fax and document systems.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to TIFF",
    seoTitle: "PDF to TIFF Converter, Multi-Page — No Upload",
    seoDescription:
      "Convert PDF to a multi-page TIFF in colour, grey, or black and white, up to 600 DPI or fax size. Runs in your browser, no upload.",
    seoHowTo: [
      "Drop one PDF or many into the workspace.",
      "Pick the colours and resolution, then click Convert to TIFF.",
      "Download one TIFF with every page, or one per page.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-tiff",
  },
  {
    id: "tiff-to-pdf",
    slug: "tiff-to-pdf",
    title: "TIFF to PDF",
    shortTitle: "TIFF → PDF",
    description:
      "Turn scans and faxes into a PDF. Every page of a multi-page TIFF is kept.",
    accept: "image/tiff,.tif,.tiff",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "TIFF to PDF Converter, All Pages — No Upload",
    seoDescription:
      "Convert multi-page TIFF, scan and fax files to PDF without losing quality. Every page is kept. Runs in your browser, no upload.",
    seoHowTo: [
      "Add one or more TIFF files.",
      "Put them in order and pick a page size if you want one.",
      "Click Create PDF and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-pdf",
  },
  {
    id: "svg-to-pdf",
    slug: "svg-to-pdf",
    title: "SVG to PDF",
    shortTitle: "SVG → PDF",
    description:
      "Turn SVG logos, icons and drawings into a PDF that stays sharp at any size.",
    accept: "image/svg+xml,.svg",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "SVG to PDF Converter, Sharp Vector — No Upload",
    seoDescription:
      "Convert SVG to a vector PDF that prints sharp at any size. Combine several drawings into one PDF. Runs in your browser, no upload.",
    seoHowTo: [
      "Add one or more SVG files.",
      "Put them in order and pick a page size if you want one.",
      "Click Create PDF and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-pdf",
  },
  {
    id: "gif-to-pdf",
    slug: "gif-to-pdf",
    title: "GIF to PDF",
    shortTitle: "GIF → PDF",
    description:
      "Put GIF pictures on PDF pages without losing a pixel.",
    accept: "image/gif,.gif",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "GIF to PDF Converter Free — No Upload",
    seoDescription:
      "Convert GIF images to PDF without losing quality. Combine several GIFs into one PDF. Runs in your browser, no upload.",
    seoHowTo: [
      "Add one or more GIF files.",
      "Put them in order and pick a page size if you want one.",
      "Click Create PDF and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-pdf",
  },
  {
    id: "bmp-to-pdf",
    slug: "bmp-to-pdf",
    title: "BMP to PDF",
    shortTitle: "BMP → PDF",
    description:
      "Turn large BMP bitmaps into a much smaller PDF without losing a pixel.",
    accept: "image/bmp,.bmp,.dib",
    multiple: true,
    ordered: true,
    actionLabel: "Create PDF",
    seoTitle: "BMP to PDF Converter, Smaller Files — No Upload",
    seoDescription:
      "Convert BMP bitmaps to PDF without losing quality, usually in a much smaller file. Runs in your browser, no upload.",
    seoHowTo: [
      "Add one or more BMP files.",
      "Put them in order and pick a page size if you want one.",
      "Click Create PDF and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-pdf",
  },
  {
    id: "pdf-privacy-check",
    slug: "pdf-privacy-check",
    title: "PDF Privacy Check",
    shortTitle: "Privacy check",
    description:
      "See what a PDF still gives away before you send it, such as text under black boxes, and get a cleaned copy.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Check PDF",
    seoTitle: "PDF Redaction & Privacy Checker Free — No Upload",
    seoDescription:
      "Find text still readable under black boxes, older versions, comments, photo locations and author names in a PDF. Get a clean copy. Nothing is uploaded.",
    seoHowTo: [
      "Choose the PDF you are about to share.",
      "Click Check PDF and read what was found.",
      "Download the cleaned copy and share that one.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "none",
  },
  {
    id: "pdf-info",
    slug: "pdf-info",
    title: "PDF Inspector",
    shortTitle: "Inspect",
    description:
      "See what is inside a PDF: page sizes, fonts, security, scripts, attachments and hidden details.",
    accept: "application/pdf,.pdf",
    multiple: true,
    ordered: false,
    actionLabel: "Inspect PDF",
    seoTitle: "PDF Inspector: Fonts, Page Size, Metadata — No Upload",
    seoDescription:
      "Check a PDF's version, page sizes, fonts, security, scripts, attachments and metadata. The file never leaves your device.",
    seoHowTo: [
      "Choose a PDF.",
      "Click Inspect PDF.",
      "Read the report, copy it or save it.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "none",
  },
  {
    id: "pdf-to-webp",
    slug: "pdf-to-webp",
    title: "PDF to WebP",
    shortTitle: "PDF → WebP",
    description:
      "Save PDF pages as WebP images, smaller than JPG at the same quality.",
    accept: "application/pdf,.pdf",
    multiple: false,
    ordered: false,
    actionLabel: "Convert to WebP",
    seoTitle: "PDF to WebP Converter Free — No Upload",
    seoDescription:
      "Turn PDF pages into WebP images. Pick the pages, resolution and quality. Nothing is uploaded.",
    seoHowTo: [
      "Choose a PDF.",
      "Pick the pages and resolution.",
      "Click Convert to WebP and download.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "pdf-webp",
  },
  {
    id: "text-to-pdf",
    slug: "text-to-pdf",
    title: "Text to PDF",
    shortTitle: "TXT → PDF",
    description:
      "Turn a plain text file into a clean PDF. Line breaks and spacing stay as they are.",
    accept: "text/plain,.txt",
    multiple: true,
    ordered: false,
    actionLabel: "Create PDF",
    seoTitle: "TXT to PDF Converter Free — No Upload",
    seoDescription:
      "Convert plain text files to PDF. Choose the font, size and paper. Works with Hindi and other Indian languages, with no upload.",
    seoHowTo: [
      "Choose a .txt file.",
      "Set the font, size and paper.",
      "Click Create PDF and download.",
    ],
    showInNav: true,
    kind: "pdf",
    ui: "text-to-pdf",
  },
  {
    id: "create-zip",
    slug: "create-zip",
    title: "Create ZIP",
    shortTitle: "Files → ZIP",
    description:
      "Put any files into one ZIP, on your device.",
    accept: "*/*",
    multiple: true,
    ordered: false,
    actionLabel: "Create ZIP",
    seoTitle: "Create ZIP File Online Free — No Upload",
    seoDescription:
      "Put any files into one ZIP archive in your browser. No upload and no account.",
    seoHowTo: [
      "Add any files.",
      "Name the ZIP and pick how hard to compress.",
      "Click Create ZIP and download.",
    ],
    showInNav: true,
    kind: "file",
    ui: "create-zip",
  },
  {
    id: "extract-zip",
    slug: "extract-zip",
    title: "Extract ZIP",
    shortTitle: "Open ZIP",
    description:
      "Open a ZIP and save only the files you need.",
    accept: "application/zip,.zip",
    multiple: true,
    ordered: false,
    actionLabel: "Open ZIP",
    seoTitle: "Extract ZIP File Online Free — No Upload",
    seoDescription:
      "Open a ZIP file in your browser and download the files you need, even a password-protected ZIP. Nothing is uploaded.",
    seoHowTo: [
      "Choose a ZIP.",
      "Click Open ZIP.",
      "Download single files, or all of them.",
    ],
    showInNav: true,
    kind: "file",
    ui: "archive-password",
  },
  {
    id: "extract-rar",
    slug: "extract-rar",
    title: "Extract RAR & 7Z",
    shortTitle: "Open RAR",
    description:
      "Open a RAR, 7z, TAR or GZ file and save the files inside.",
    accept: "application/vnd.rar,application/x-rar-compressed,application/x-7z-compressed,application/x-tar,application/gzip,application/x-gzip,application/x-bzip2,application/x-xz,application/vnd.ms-cab-compressed,application/x-iso9660-image,.rar,.7z,.tar,.tgz,.gz,.tbz2,.bz2,.txz,.xz,.cab,.iso",
    multiple: true,
    ordered: false,
    actionLabel: "Open archive",
    seoTitle: "Extract RAR and 7Z Files Online Free — No Upload",
    seoDescription:
      "Open RAR, 7z, TAR, GZ and ISO files in your browser and download what is inside, password-protected ones too. Nothing is uploaded.",
    seoHowTo: [
      "Choose a RAR, 7z, TAR or GZ file.",
      "Click Open archive.",
      "Download single files, or all of them as a ZIP.",
    ],
    showInNav: true,
    kind: "file",
    ui: "archive-password",
  },
  {
    id: "encrypt-file",
    slug: "encrypt-file",
    title: "Encrypt a File",
    shortTitle: "Lock any file",
    description:
      "Lock any file with a password using AES-256, before you email it or store it in the cloud.",
    accept: "*/*",
    multiple: true,
    ordered: false,
    actionLabel: "Lock file",
    seoTitle: "Encrypt a File With a Password Free — No Upload",
    seoDescription:
      "Lock any file with a password using AES-256 in your browser. Open it again here with the same password. Nothing is uploaded.",
    seoHowTo: [
      "Add the files to lock.",
      "Type a password twice.",
      "Click Lock file and download.",
    ],
    showInNav: true,
    kind: "file",
    ui: "password-confirm",
  },
  {
    id: "decrypt-file",
    slug: "decrypt-file",
    title: "Decrypt a File",
    shortTitle: "Open .enc file",
    description:
      "Open a file that was locked with Encrypt a File.",
    accept: ".enc",
    multiple: true,
    ordered: false,
    actionLabel: "Open file",
    seoTitle: "Decrypt .enc File Locked Here — No Upload",
    seoDescription:
      "Open a .enc file you locked with iHateUpload. Type the password and get the original file back, on your device.",
    seoHowTo: [
      "Add the .enc file.",
      "Type the password it was locked with.",
      "Click Open file and download the original.",
    ],
    showInNav: true,
    kind: "file",
    ui: "password",
  },
  {
    id: "file-checksum",
    slug: "file-checksum",
    title: "File Checksum",
    shortTitle: "Check a download",
    description:
      "Get the SHA-256, SHA-1, SHA-512, MD5 and CRC32 of any file, and check it against the one a download page shows.",
    accept: "*/*",
    multiple: true,
    ordered: false,
    actionLabel: "Get checksums",
    seoTitle: "File Checksum SHA-256 & MD5 Online — No Upload",
    seoDescription:
      "Get the SHA-256, MD5, SHA-1, SHA-512 or CRC32 hash of any file and check it against a download page. Works on files of many GB. Nothing is uploaded.",
    seoHowTo: [
      "Add the file, even a large disk image.",
      "Paste the checksum from the download page, if you have one.",
      "Click Get checksums to see every hash and whether yours matches.",
    ],
    showInNav: true,
    kind: "file",
    ui: "checksum",
  },
  {
    id: "image-palette",
    slug: "image-palette",
    title: "Color Palette From Image",
    shortTitle: "Pick colours",
    description:
      "Get the main colours of a photo, logo or screenshot as hex codes, CSS and a swatch picture.",
    accept: ANY_IMAGE,
    multiple: true,
    ordered: false,
    actionLabel: "Get colours",
    seoTitle: "Color Palette From Image Free — Hex Codes, No Upload",
    seoDescription:
      "Pull the main colours from any image: hex and RGB codes, how much of the picture each covers, CSS variables and a swatch PNG. Nothing is uploaded.",
    seoHowTo: [
      "Add a photo, logo or screenshot.",
      "Pick how many colours you want.",
      "Click Get colours, then copy the codes or download the swatches.",
    ],
    showInNav: true,
    kind: "image",
    ui: "palette",
  },
  {
    id: "image-to-svg",
    slug: "image-to-svg",
    title: "Image to SVG",
    shortTitle: "PNG → SVG",
    description:
      "Turn a logo, drawing or icon into a sharp SVG that scales to any size.",
    accept: ANY_PHOTO,
    multiple: true,
    ordered: false,
    actionLabel: "Make SVG",
    seoTitle: "PNG to SVG Converter Free — Image to Vector, No Upload",
    seoDescription:
      "Convert PNG or JPG to SVG in your browser. Logos, drawings and icons are traced into clean vector shapes, in colour or black and white. Nothing is uploaded.",
    seoHowTo: [
      "Add a logo, drawing or icon.",
      "Pick colour or black and white.",
      "Click Make SVG and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "trace",
  },
  {
    id: "black-white-image",
    slug: "black-white-image",
    title: "Black & White Image",
    shortTitle: "Grey or two-tone",
    description:
      "Turn a colour photo into black and white: soft greys, pure two-tone, or a dotted print look.",
    accept: ANY_PHOTO,
    multiple: true,
    ordered: false,
    actionLabel: "Make black & white",
    seoTitle: "Black and White Image Converter Free — No Upload",
    seoDescription:
      "Convert a photo to black and white or grayscale online free. Choose soft greys, pure black and white, or dots. Runs in your browser, nothing is uploaded.",
    seoHowTo: [
      "Add your pictures.",
      "Pick grey, black and white, or dots.",
      "Click Make black & white and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-mono",
  },
  {
    id: "read-barcode",
    slug: "read-barcode",
    title: "Barcode Reader",
    shortTitle: "Read a barcode",
    description:
      "Read barcodes and 2D codes from a photo: EAN, UPC, ISBN, Code 128, Code 39, Data Matrix, PDF417, QR and more.",
    accept: ANY_IMAGE,
    multiple: true,
    ordered: false,
    actionLabel: "Read barcodes",
    seoTitle: "Barcode Reader From Image Online Free — No Upload",
    seoDescription:
      "Scan barcodes from a photo: EAN-13, UPC-A, ISBN, Code 128, Code 39, ITF, Data Matrix, PDF417, Aztec and QR, several per picture. Nothing is uploaded.",
    seoHowTo: [
      "Add a photo or screenshot with one or more barcodes.",
      "Click Read barcodes.",
      "Copy the numbers. Books also show their ISBN-10.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "read-qr-code",
    slug: "read-qr-code",
    title: "Read QR Code",
    shortTitle: "QR from photo",
    description:
      "Read the QR code in a photo or screenshot: links, Wi-Fi passwords, UPI payments and plain text.",
    accept: ANY_IMAGE,
    multiple: true,
    ordered: false,
    actionLabel: "Read QR code",
    seoTitle: "Read QR Code From Image Online Free — No Upload",
    seoDescription:
      "Scan a QR code from a photo or screenshot in your browser. Shows the link, Wi-Fi password or UPI payee before you open anything. Nothing is uploaded.",
    seoHowTo: [
      "Add a photo or screenshot with a QR code in it.",
      "Click Read QR code.",
      "Copy the text, and check any link or payee before you use it.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "csv-to-excel",
    slug: "csv-to-excel",
    title: "CSV to Excel",
    shortTitle: "CSV → Excel",
    description: "Convert CSV or TSV files into Excel workbooks with filters. Keep leading zeros and long IDs.",
    accept: ".csv,.tsv,text/csv,text/tab-separated-values",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to Excel",
    seoTitle: "CSV to Excel Converter Free — No Upload",
    seoDescription: "Convert CSV or TSV files into Excel workbooks with filters. Keep leading zeros and long IDs. Download XLSX files directly from your browser.",
    seoHowTo: [
      "Choose one or more CSV files, up to 10 MB each.",
      "Click Convert to Excel.",
      "Save one XLSX workbook per file.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "json-to-excel",
    slug: "json-to-excel",
    title: "JSON to Excel",
    shortTitle: "JSON → Excel",
    description: "Turn JSON records or JSON Lines into an Excel table with a column for each field.",
    accept: ".json,.jsonl,.ndjson,application/json",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to Excel",
    seoTitle: "JSON to Excel Converter Free — No Upload",
    seoDescription: "Turn JSON records or JSON Lines into an Excel table with a column for each field. Download XLSX files directly from your browser.",
    seoHowTo: [
      "Choose one or more JSON files, up to 10 MB each.",
      "Click Convert to Excel.",
      "Save one XLSX workbook per file.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "csv-to-json",
    slug: "csv-to-json",
    title: "CSV to JSON",
    shortTitle: "CSV → JSON",
    description:
      "Turn a CSV or spreadsheet export into a JSON list, one object per row, keyed by the header.",
    accept: ".csv,.tsv,text/csv,text/tab-separated-values",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to JSON",
    seoTitle: "CSV to JSON Converter Free — No Upload",
    seoDescription:
      "Convert CSV to JSON in your browser. Commas, semicolons or tabs, quoted cells and line breaks handled; IDs keep their leading zeros. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more CSV files. The first row is used for the names.",
      "Click Convert to JSON.",
      "Copy the JSON or download the .json file.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "split-csv",
    slug: "split-csv",
    title: "Split CSV",
    shortTitle: "Split a CSV",
    description:
      "Cut a big CSV into smaller files of so many rows, with the header on each.",
    accept: ".csv,.tsv,text/csv,text/tab-separated-values",
    multiple: true,
    ordered: false,
    actionLabel: "Split CSV",
    seoTitle: "Split CSV File Free — Large CSV Splitter, No Upload",
    seoDescription:
      "Split a large CSV into smaller files in your browser. Every part keeps the header row, and quoted cells with line breaks stay whole. Nothing is uploaded.",
    seoHowTo: [
      "Add a CSV file.",
      "Pick how many rows go in each file.",
      "Click Split CSV and download the parts, one by one or as a ZIP.",
    ],
    showInNav: true,
    kind: "file",
    ui: "split-csv",
  },
  {
    id: "merge-csv",
    slug: "merge-csv",
    title: "Merge CSV",
    shortTitle: "Combine CSVs",
    description:
      "Combine several CSV files into one. Columns are matched by name, so their order does not matter.",
    accept: ".csv,.tsv,text/csv,text/tab-separated-values",
    multiple: true,
    ordered: true,
    actionLabel: "Merge CSV",
    seoTitle: "Merge CSV Files Online Free — Combine CSVs, No Upload",
    seoDescription:
      "Combine multiple CSV files into one in your browser. Columns line up by header name, and you can add a column with each row's file name. No upload.",
    seoHowTo: [
      "Add two or more CSV files and put them in order.",
      "Choose whether to add a column with the file name.",
      "Click Merge CSV and download one CSV that opens in Excel.",
    ],
    showInNav: true,
    kind: "file",
    ui: "merge-csv",
  },
  {
    id: "yaml-to-json",
    slug: "yaml-to-json",
    title: "YAML to JSON",
    shortTitle: "YAML → JSON",
    description:
      "Turn a YAML config, Compose file or Kubernetes manifest into JSON.",
    accept: ".yaml,.yml,application/yaml,application/x-yaml,text/yaml",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to JSON",
    seoTitle: "YAML to JSON Converter Free — No Upload",
    seoDescription:
      "Convert YAML to JSON in your browser. Anchors and merge keys are resolved, several documents become one list, and errors show the line. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more .yaml or .yml files.",
      "Click Convert to JSON.",
      "Copy the JSON or download the .json files.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "json-to-yaml",
    slug: "json-to-yaml",
    title: "JSON to YAML",
    shortTitle: "JSON → YAML",
    description:
      "Turn JSON into clean, readable YAML for configs and CI files.",
    accept: ".json,application/json",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to YAML",
    seoTitle: "JSON to YAML Converter Free — No Upload",
    seoDescription:
      "Convert JSON to YAML in your browser. Values like yes, on and dates are quoted so they stay text in every YAML reader. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more .json files.",
      "Click Convert to YAML.",
      "Copy the YAML or download the .yaml files.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "xml-to-json",
    slug: "xml-to-json",
    title: "XML to JSON",
    shortTitle: "XML → JSON",
    description:
      "Turn an XML file, feed or API response into JSON. Attributes, lists and namespaces come along.",
    accept: ".xml,application/xml,text/xml",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to JSON",
    seoTitle: "XML to JSON Converter Free — No Upload",
    seoDescription:
      "Convert XML to JSON in your browser. Attributes become @ keys, repeated tags become lists, and errors show the line. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more .xml files.",
      "Click Convert to JSON.",
      "Copy the JSON or download the .json files.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "json-to-xml",
    slug: "json-to-xml",
    title: "JSON to XML",
    shortTitle: "JSON → XML",
    description:
      "Turn JSON into indented XML. Keys starting with @ become attributes, and lists repeat the tag.",
    accept: ".json,application/json",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to XML",
    seoTitle: "JSON to XML Converter Free — No Upload",
    seoDescription:
      "Convert JSON to valid, indented XML in your browser. Keys that cannot be tag names are fixed and listed. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more .json files.",
      "Click Convert to XML.",
      "Copy the XML or download the .xml files.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "srt-to-vtt",
    slug: "srt-to-vtt",
    title: "SRT to VTT",
    shortTitle: "SRT → VTT",
    description:
      "Turn SRT subtitles into WebVTT for web players, YouTube and HTML5 video.",
    accept: ".srt,application/x-subrip",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to VTT",
    seoTitle: "SRT to VTT Converter Free — Subtitles, No Upload",
    seoDescription:
      "Convert SRT subtitle files to WebVTT in your browser. Times stay exact to the millisecond, accents and italics are kept. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more .srt files.",
      "Click Convert to VTT.",
      "Copy the text or download the .vtt files.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "vtt-to-srt",
    slug: "vtt-to-srt",
    title: "VTT to SRT",
    shortTitle: "VTT → SRT",
    description:
      "Turn WebVTT subtitles into SRT for VLC, Premiere, CapCut and TVs.",
    accept: ".vtt,text/vtt",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to SRT",
    seoTitle: "VTT to SRT Converter Free — Subtitles, No Upload",
    seoDescription:
      "Convert WebVTT subtitles to SRT in your browser. Speaker names are kept, web-only styling is removed so every player shows clean text. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more .vtt files.",
      "Click Convert to SRT.",
      "Copy the text or download the .srt files.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },

  {
    id: "file-compare",
    slug: "file-compare",
    title: "Compare Files",
    shortTitle: "Compare files",
    description: "Check whether two files are identical, byte for byte.",
    accept: "*/*",
    multiple: true,
    ordered: false,
    actionLabel: "Compare files",
    seoTitle: "Compare Two Files Online Byte by Byte",
    seoDescription: "Compare any two files in your browser. Check whether their bytes match and find the first difference in files of equal size.",
    seoHowTo: [
      "Choose two files of any format.",
      "Click Compare files.",
      "Read the result or save the comparison as text.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "excel-to-csv",
    slug: "excel-to-csv",
    title: "Excel to CSV",
    shortTitle: "Excel → CSV",
    description:
      "Save every sheet of an Excel or OpenDocument file as CSV, with cells as Excel shows them.",
    accept:
      ".xlsx,.xls,.xlsm,.xlsb,.ods,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.ms-excel.sheet.macroenabled.12,application/vnd.ms-excel.sheet.binary.macroenabled.12,application/vnd.oasis.opendocument.spreadsheet",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to CSV",
    seoTitle: "Excel to CSV Converter Free — Every Sheet, No Upload",
    seoDescription:
      "Convert XLSX, XLS or ODS to CSV in your browser. Each visible sheet becomes its own CSV, dates and amounts stay as Excel shows them. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more spreadsheets.",
      "Click Convert to CSV.",
      "Download one CSV per sheet, or all of them as a ZIP.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "excel-to-json",
    slug: "excel-to-json",
    title: "Excel to JSON",
    shortTitle: "Excel → JSON",
    description:
      "Turn a spreadsheet into JSON: one object per row, keyed by the header row, one list per sheet.",
    accept:
      ".xlsx,.xls,.xlsm,.xlsb,.ods,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,application/vnd.ms-excel.sheet.macroenabled.12,application/vnd.ms-excel.sheet.binary.macroenabled.12,application/vnd.oasis.opendocument.spreadsheet",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to JSON",
    seoTitle: "Excel to JSON Converter Free — No Upload",
    seoDescription:
      "Convert XLSX, XLS or ODS to JSON in your browser. The first row names the fields, each sheet gives one list, IDs keep leading zeros. Nothing is uploaded.",
    seoHowTo: [
      "Add a spreadsheet whose first row holds the column names.",
      "Click Convert to JSON.",
      "Copy the JSON or download the .json file.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "image-to-base64",
    slug: "image-to-base64",
    title: "Image to Base64",
    shortTitle: "Image → Base64",
    description:
      "Turn a picture into a Base64 data URI, with CSS and HTML ready to paste.",
    accept: "image/png,image/jpeg,image/gif,image/webp,image/avif,image/bmp,image/svg+xml,image/x-icon,.png,.jpg,.jpeg,.gif,.webp,.avif,.bmp,.svg,.ico",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to Base64",
    seoTitle: "Image to Base64 Converter Free — No Upload",
    seoDescription:
      "Convert PNG, JPG, SVG, WebP or GIF to a Base64 data URI in your browser, with CSS background and HTML img code ready to paste. Nothing is uploaded.",
    seoHowTo: [
      "Add a picture, best a small icon or logo.",
      "Click Convert to Base64.",
      "Copy the data URI, CSS or HTML.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "json-to-csv",
    slug: "json-to-csv",
    title: "JSON to CSV",
    shortTitle: "JSON → CSV",
    description:
      "Turn a JSON list or API response into a CSV that opens in Excel, with nested fields as their own columns.",
    accept: ".json,.jsonl,.ndjson,application/json",
    multiple: true,
    ordered: false,
    actionLabel: "Convert to CSV",
    seoTitle: "JSON to CSV Converter Free — No Upload",
    seoDescription:
      "Convert JSON or JSON Lines to CSV in your browser. Nested objects become columns, every key gets a column, and Excel keeps accents. Nothing is uploaded.",
    seoHowTo: [
      "Add a .json or .jsonl file.",
      "Click Convert to CSV.",
      "Download the CSV and open it in Excel or Google Sheets.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "duplicate-files",
    slug: "duplicate-files",
    title: "Find Duplicate Files",
    shortTitle: "Find duplicates",
    description: "Group files with matching contents and see how much space the extra copies use.",
    accept: "*/*",
    multiple: true,
    ordered: false,
    actionLabel: "Find duplicates",
    seoTitle: "Duplicate File Finder Online by Content",
    seoDescription: "Find duplicate files by size and SHA-256 checksum even if their names differ. Everything runs on your device.",
    seoHowTo: [
      "Choose two or more files.",
      "Click Find duplicates.",
      "Review each group of matching files or download the list.",
    ],
    showInNav: true,
    kind: "file",
    ui: "none",
  },
  {
    id: "trim-video",
    slug: "trim-video",
    title: "Trim Video",
    shortTitle: "Cut a video",
    description:
      "Cut out the part of a video you want. Play it, mark the start and end, and save.",
    accept: VIDEO,
    multiple: false,
    ordered: false,
    actionLabel: "Trim video",
    seoTitle: "Trim Video Online Free — No Upload, No Watermark",
    seoDescription:
      "Cut a video in your browser. Mark the start and end while it plays, or cut with no quality loss. No upload, no watermark.",
    seoHowTo: [
      "Choose a video.",
      "Play it and mark the start and the end.",
      "Click Trim video and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "video-trim",
  },
  {
    id: "compress-video",
    slug: "compress-video",
    title: "Compress Video",
    shortTitle: "Smaller video",
    description:
      "Make a video smaller for email, WhatsApp or a form.",
    accept: VIDEO,
    multiple: true,
    ordered: false,
    actionLabel: "Compress video",
    seoTitle: "Compress Video Free — No Upload, No Watermark",
    seoDescription:
      "Make MP4 and MOV videos smaller in your browser. Pick how small, and limit the size to 1080p, 720p or 480p. Nothing is uploaded.",
    seoHowTo: [
      "Add your videos.",
      "Pick how small they should be.",
      "Click Compress video and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "video-compress",
  },
  {
    id: "convert-video",
    slug: "convert-video",
    title: "Convert Video",
    shortTitle: "MOV, MKV, WebM → MP4",
    description:
      "Turn MOV, MKV and WebM videos into MP4 that plays everywhere, or make a WebM.",
    accept: VIDEO,
    multiple: true,
    ordered: false,
    actionLabel: "Convert video",
    seoTitle: "MOV to MP4 Converter Free — No Upload",
    seoDescription:
      "Convert MOV, MKV and WebM to MP4, or MP4 to WebM, in your browser. Videos that already fit are repacked with no quality loss.",
    seoHowTo: [
      "Add your videos.",
      "Choose MP4 or WebM.",
      "Click Convert video and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "video-convert",
  },
  {
    id: "mute-video",
    slug: "mute-video",
    title: "Remove Sound From Video",
    shortTitle: "Mute a video",
    description:
      "Save a silent copy of a video. The picture is not touched.",
    accept: VIDEO,
    multiple: true,
    ordered: false,
    actionLabel: "Remove sound",
    seoTitle: "Remove Audio From Video Free — No Upload",
    seoDescription:
      "Mute a video in your browser. Only the sound is taken out, so the picture keeps its full quality. Nothing is uploaded.",
    seoHowTo: [
      "Add your videos.",
      "Click Remove sound.",
      "Download the silent copy.",
    ],
    showInNav: true,
    kind: "media",
    ui: "none",
  },
  {
    id: "merge-video",
    slug: "merge-video",
    title: "Merge Videos",
    shortTitle: "Videos → one file",
    description:
      "Join videos into one MP4, in the order you want. Any mix of sizes and formats.",
    accept: VIDEO,
    multiple: true,
    ordered: true,
    actionLabel: "Merge videos",
    seoTitle: "Merge Videos Online Free — Join MP4 Clips, No Upload",
    seoDescription:
      "Join MP4, MOV and WebM clips into one video in your browser. Phone clips of any size fit together. No watermark, nothing is uploaded.",
    seoHowTo: [
      "Add your videos and put them in order.",
      "Click Merge videos.",
      "Download one MP4.",
    ],
    showInNav: true,
    kind: "media",
    ui: "none",
  },
  {
    id: "add-audio-to-video",
    slug: "add-audio-to-video",
    title: "Add Audio to Video",
    shortTitle: "Add music",
    description:
      "Put a song or voice-over on a video, in place of its sound or under it. The picture is not touched.",
    accept: SOUND,
    multiple: true,
    ordered: false,
    actionLabel: "Add audio",
    seoTitle: "Add Audio to Video Free — Add Music to MP4, No Upload",
    seoDescription:
      "Add music or a voice-over to a video in your browser. Replace its sound or keep it under the song; music loops or fades out. No re-encoding, no upload.",
    seoHowTo: [
      "Add a video and a song or other sound file.",
      "Choose to replace the video's sound or keep it under the music.",
      "Click Add audio and download the video.",
    ],
    showInNav: true,
    kind: "media",
    ui: "add-audio",
  },
  {
    id: "add-subtitles-to-video",
    slug: "add-subtitles-to-video",
    title: "Add Subtitles to Video",
    shortTitle: "Add subtitles",
    description:
      "Burn SRT or VTT subtitles into a video, so they show on every phone, player and social app.",
    accept: `${VIDEO},.srt,.vtt,application/x-subrip,text/vtt`,
    multiple: true,
    ordered: false,
    actionLabel: "Add subtitles",
    seoTitle: "Add Subtitles to Video — Burn SRT into MP4, No Upload",
    seoDescription:
      "Burn SRT or VTT subtitles into a video in your browser, so they show in every player and app. Pick size, place and style. Nothing is uploaded.",
    seoHowTo: [
      "Add a video and its SRT or VTT subtitle file.",
      "Pick the text size, top or bottom, and outline or box.",
      "Click Add subtitles and download the MP4.",
    ],
    showInNav: true,
    kind: "media",
    ui: "burn-subtitles",
  },
  {
    id: "watermark-video",
    slug: "watermark-video",
    title: "Watermark Video",
    shortTitle: "Watermark video",
    description:
      "Stamp your name or brand on a video, in a corner or repeated across it, before you share it.",
    accept: VIDEO,
    multiple: true,
    ordered: false,
    actionLabel: "Add watermark",
    seoTitle: "Watermark Video Free — Add Text to Video, No Upload",
    seoDescription:
      "Add a text watermark to a video in your browser: a corner, the middle or tiled across. Pick size, strength and colour. Saved as MP4. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more videos.",
      "Type the text and pick where it goes.",
      "Click Add watermark and download the MP4.",
    ],
    showInNav: true,
    kind: "media",
    ui: "image-watermark",
  },
  {
    id: "crop-video",
    slug: "crop-video",
    title: "Crop Video",
    shortTitle: "Square, 9:16, 16:9",
    description:
      "Crop a video to a square, upright or wide shape for Reels, Shorts and posts.",
    accept: VIDEO,
    multiple: false,
    ordered: false,
    actionLabel: "Crop video",
    seoTitle: "Crop Video Online Free — 9:16, 1:1, 16:9, No Upload",
    seoDescription:
      "Crop a video to 9:16, 1:1, 4:5, 4:3 or 16:9 and choose the part to keep. Runs in your browser with no watermark.",
    seoHowTo: [
      "Choose a video.",
      "Pick a shape and slide the frame.",
      "Click Crop video and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "video-crop",
  },
  {
    id: "resize-video",
    slug: "resize-video",
    title: "Resize Video",
    shortTitle: "1080p, 720p, 480p",
    description:
      "Scale a video down to 1080p, 720p, 480p or 360p.",
    accept: VIDEO,
    multiple: true,
    ordered: false,
    actionLabel: "Resize video",
    seoTitle: "Resize Video to 720p or 480p Free — No Upload",
    seoDescription:
      "Scale videos down to 1080p, 720p, 480p or 360p in your browser. No upload and no watermark.",
    seoHowTo: [
      "Add your videos.",
      "Pick the new size.",
      "Click Resize video and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "video-resize",
  },
  {
    id: "rotate-video",
    slug: "rotate-video",
    title: "Rotate Video",
    shortTitle: "Turn or mirror",
    description:
      "Turn a sideways video upright with no quality loss, or mirror it.",
    accept: VIDEO,
    multiple: true,
    ordered: false,
    actionLabel: "Rotate video",
    seoTitle: "Rotate Video Free — No Upload, No Quality Loss",
    seoDescription:
      "Turn a sideways or upside-down video the right way up, or mirror it. Turning keeps every bit of quality. Nothing is uploaded.",
    seoHowTo: [
      "Add your videos.",
      "Pick how far to turn, or mirror.",
      "Click Rotate video and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "video-rotate",
  },
  {
    id: "change-video-speed",
    slug: "change-video-speed",
    title: "Change Video Speed",
    shortTitle: "Faster or slower",
    description:
      "Speed up or slow down a video. Voices keep their normal pitch.",
    accept: VIDEO,
    multiple: true,
    ordered: false,
    actionLabel: "Change speed",
    seoTitle: "Change Video Speed Free — Keeps Voice Pitch, No Upload",
    seoDescription:
      "Play a video from 0.25x to 4x and save it that way. Voices keep their pitch. Runs in your browser.",
    seoHowTo: [
      "Add your videos.",
      "Pick the speed.",
      "Click Change speed and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "video-speed",
  },
  {
    id: "gif-to-mp4",
    slug: "gif-to-mp4",
    title: "GIF to MP4",
    shortTitle: "GIF → MP4",
    description:
      "Turn an animated GIF into an MP4 video that is much smaller and plays everywhere.",
    accept: "image/gif,.gif",
    multiple: true,
    ordered: false,
    actionLabel: "Make MP4",
    seoTitle: "GIF to MP4 Converter Free — No Upload, No Watermark",
    seoDescription:
      "Convert animated GIFs to MP4 in your browser for WhatsApp, Instagram and X. Every frame keeps its timing, and nothing is uploaded.",
    seoHowTo: [
      "Add one or more GIFs.",
      "Click Make MP4.",
      "Download the videos.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "compress-gif",
    slug: "compress-gif",
    title: "Compress GIF",
    shortTitle: "Compress GIF",
    description:
      "Make an animated GIF smaller for Slack, Discord, email or a website, and keep it moving.",
    accept: "image/gif,.gif",
    multiple: true,
    ordered: false,
    actionLabel: "Compress GIF",
    seoTitle: "Compress GIF Online Free — Reduce GIF Size, No Upload",
    seoDescription:
      "Reduce animated GIF file size in your browser. Only changed pixels are kept, colours are trimmed, and you can shrink or drop frames. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more animated GIFs.",
      "Pick how strong, and a smaller size or fewer frames if you need more.",
      "Click Compress GIF and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "compress-gif",
  },
  {
    id: "resize-gif",
    slug: "resize-gif",
    title: "Resize GIF",
    shortTitle: "Resize GIF",
    description:
      "Make an animated GIF smaller or larger and keep every frame moving. Pick a percentage or an exact width.",
    accept: "image/gif,.gif",
    multiple: true,
    ordered: false,
    actionLabel: "Resize GIF",
    seoTitle: "Resize GIF Online Free — Change GIF Size, No Upload",
    seoDescription:
      "Resize animated GIFs in your browser by percentage or exact width. Every frame, its timing and see-through parts are kept. Free, nothing is uploaded.",
    seoHowTo: [
      "Add one or more animated GIFs.",
      "Pick a percentage or type an exact width.",
      "Click Resize GIF and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "resize-gif",
  },
  {
    id: "gif-speed",
    slug: "gif-speed",
    title: "Change GIF Speed",
    shortTitle: "GIF speed",
    description:
      "Speed up or slow down an animated GIF. Every frame keeps its place, and the GIF still loops.",
    accept: "image/gif,.gif",
    multiple: true,
    ordered: false,
    actionLabel: "Change speed",
    seoTitle: "Change GIF Speed Online — Speed Up or Slow Down a GIF",
    seoDescription:
      "Make an animated GIF faster or slower in your browser, from a quarter speed to four times. Frames too fast for browsers are merged. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more animated GIFs.",
      "Pick how much faster or slower.",
      "Click Change speed and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "gif-speed",
  },
  {
    id: "reverse-gif",
    slug: "reverse-gif",
    title: "Reverse GIF",
    shortTitle: "Reverse GIF",
    description:
      "Play an animated GIF backwards, or forwards and then back as a boomerang loop.",
    accept: "image/gif,.gif",
    multiple: true,
    ordered: false,
    actionLabel: "Reverse GIF",
    seoTitle: "Reverse GIF Online Free — Play GIF Backwards, No Upload",
    seoDescription:
      "Reverse an animated GIF in your browser, or make a boomerang that plays forwards and then back. Timing and transparency are kept. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more animated GIFs.",
      "Choose backwards or boomerang.",
      "Click Reverse GIF and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "reverse-gif",
  },
  {
    id: "crop-gif",
    slug: "crop-gif",
    title: "Crop GIF",
    shortTitle: "Crop GIF",
    description:
      "Drag a box on an animated GIF to cut off the edges, and keep it moving.",
    accept: "image/gif,.gif",
    multiple: true,
    ordered: false,
    actionLabel: "Crop GIF",
    seoTitle: "Crop GIF Online Free — Cut an Animated GIF, No Upload",
    seoDescription:
      "Crop an animated GIF in your browser. Drag a box to cut borders or captions. Every frame keeps its timing and sharpness. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more animated GIFs.",
      "Drag the box over the part you want to keep.",
      "Click Crop GIF and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "image-crop",
  },
  {
    id: "rotate-gif",
    slug: "rotate-gif",
    title: "Rotate & Flip GIF",
    shortTitle: "Rotate GIF",
    description:
      "Turn an animated GIF a quarter or half turn, or mirror it, and keep it moving.",
    accept: "image/gif,.gif",
    multiple: true,
    ordered: false,
    actionLabel: "Rotate GIF",
    seoTitle: "Rotate GIF Online Free — Turn or Flip an Animated GIF",
    seoDescription:
      "Rotate an animated GIF 90 or 180 degrees, or flip it, in your browser. Every frame, its timing and transparency are kept. Nothing is uploaded.",
    seoHowTo: [
      "Add one or more animated GIFs.",
      "Pick a turn, a flip, or both.",
      "Click Rotate GIF and download.",
    ],
    showInNav: true,
    kind: "image",
    ui: "rotate-gif",
  },
  {
    id: "split-gif",
    slug: "split-gif",
    title: "Split GIF into Frames",
    shortTitle: "GIF → frames",
    description:
      "Save every frame of an animated GIF as a PNG picture, see-through parts included.",
    accept: "image/gif,.gif",
    multiple: true,
    ordered: false,
    actionLabel: "Split GIF",
    seoTitle: "Split GIF into Frames — GIF to PNG Images, Free",
    seoDescription:
      "Save every frame of an animated GIF as a PNG, exactly as it shows in the animation, with its timing noted. Download them as a ZIP. Nothing is uploaded.",
    seoHowTo: [
      "Add an animated GIF.",
      "Click Split GIF.",
      "Download the frames one by one or as a ZIP.",
    ],
    showInNav: true,
    kind: "image",
    ui: "none",
  },
  {
    id: "audio-to-video",
    slug: "audio-to-video",
    title: "Audio to Video",
    shortTitle: "MP3 → MP4",
    description:
      "Turn a song or voice recording and a picture into an MP4 video for YouTube, WhatsApp or Instagram.",
    accept: `${SOUND},${ANY_PHOTO}`,
    multiple: true,
    ordered: false,
    actionLabel: "Make video",
    seoTitle: "MP3 to MP4 Converter Free — Audio + Picture, No Upload",
    seoDescription:
      "Make an MP4 video from an MP3 and a picture, or the song's cover art. Wide, square or tall for YouTube, Instagram and WhatsApp. Nothing is uploaded.",
    seoHowTo: [
      "Add a song or recording, and a picture if you like.",
      "Pick the video's shape.",
      "Click Make video and download the MP4.",
    ],
    showInNav: true,
    kind: "image",
    ui: "audio-video",
  },
  {
    id: "video-to-gif",
    slug: "video-to-gif",
    title: "Video to GIF",
    shortTitle: "MP4 → GIF",
    description:
      "Turn a few seconds of a video into an animated GIF.",
    accept: VIDEO,
    multiple: false,
    ordered: false,
    actionLabel: "Make GIF",
    seoTitle: "Video to GIF Converter Free — No Upload, No Watermark",
    seoDescription:
      "Turn part of an MP4, MOV or WebM video into an animated GIF. Set the start, length, width and smoothness. No watermark.",
    seoHowTo: [
      "Choose a video.",
      "Pick where the GIF starts and how long it is.",
      "Click Make GIF and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "video-gif",
  },
  {
    id: "video-to-images",
    slug: "video-to-images",
    title: "Video to Images",
    shortTitle: "Video → JPG, PNG",
    description:
      "Save still pictures from a video, evenly spread or every few seconds.",
    accept: VIDEO,
    multiple: false,
    ordered: false,
    actionLabel: "Save pictures",
    seoTitle: "Extract Frames From Video Free — No Upload",
    seoDescription:
      "Save frames from a video as JPG or PNG at full size. Evenly spread, or one every few seconds. Nothing is uploaded.",
    seoHowTo: [
      "Choose a video.",
      "Pick how many pictures, or the time between them.",
      "Click Save pictures and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "video-frames",
  },
  {
    id: "video-to-mp3",
    slug: "video-to-mp3",
    title: "Video to MP3",
    shortTitle: "MP4 → MP3",
    description:
      "Save the sound of a video as MP3, M4A or WAV.",
    accept: VIDEO,
    multiple: true,
    ordered: false,
    actionLabel: "Save sound",
    seoTitle: "MP4 to MP3 Converter Free — No Upload",
    seoDescription:
      "Take the sound out of MP4, MOV and WebM videos and save it as MP3, M4A or WAV. Runs in your browser, nothing is uploaded.",
    seoHowTo: [
      "Add your videos.",
      "Choose MP3, M4A or WAV.",
      "Click Save sound and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "audio-convert",
  },
  {
    id: "convert-audio",
    slug: "convert-audio",
    title: "Convert Audio",
    shortTitle: "M4A, WAV, OPUS → MP3",
    description:
      "Turn M4A, WAV, FLAC, OGG and WhatsApp voice notes into MP3, or save as M4A or WAV.",
    accept: SOUND,
    multiple: true,
    ordered: false,
    actionLabel: "Convert audio",
    seoTitle: "M4A, WAV and OPUS to MP3 Converter Free — No Upload",
    seoDescription:
      "Convert M4A, WAV, FLAC, OGG and WhatsApp OPUS voice notes to MP3, M4A or WAV in your browser. Nothing is uploaded.",
    seoHowTo: [
      "Add your sounds.",
      "Choose MP3, M4A or WAV.",
      "Click Convert audio and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "audio-convert",
  },
  {
    id: "trim-audio",
    slug: "trim-audio",
    title: "Trim Audio",
    shortTitle: "Cut a song or recording",
    description:
      "Cut out part of a song or recording, with smooth fades.",
    accept: SOUND,
    multiple: false,
    ordered: false,
    actionLabel: "Trim audio",
    seoTitle: "Trim Audio Online Free — MP3 Cutter, No Upload",
    seoDescription:
      "Cut an MP3, M4A or WAV in your browser. Mark the start and end while it plays, add fades, and save as MP3. Nothing is uploaded.",
    seoHowTo: [
      "Choose a sound.",
      "Play it and mark the start and the end.",
      "Click Trim audio and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "audio-trim",
  },
  {
    id: "join-audio",
    slug: "join-audio",
    title: "Join Audio",
    shortTitle: "Sounds → one file",
    description:
      "Join songs or recordings into one file, in the order you want.",
    accept: SOUND,
    multiple: true,
    ordered: true,
    actionLabel: "Join audio",
    seoTitle: "Join Audio Files Free — MP3 Merger, No Upload",
    seoDescription:
      "Merge MP3, M4A, WAV and other sounds into one file. Set the order and add a pause between them. Nothing is uploaded.",
    seoHowTo: [
      "Add your sounds and put them in order.",
      "Add a pause between them if you like.",
      "Click Join audio and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "audio-join",
  },
  {
    id: "change-audio-volume",
    slug: "change-audio-volume",
    title: "Change Audio Volume",
    shortTitle: "Louder or quieter",
    description:
      "Make a quiet recording louder without distortion, or set the volume yourself.",
    accept: SOUND,
    multiple: true,
    ordered: false,
    actionLabel: "Change volume",
    seoTitle: "Make Audio Louder Free — No Upload",
    seoDescription:
      "Raise a quiet recording to full level without distortion, or turn it up or down by hand, with fades. Runs in your browser.",
    seoHowTo: [
      "Add your sounds.",
      "Pick full level, or set the volume.",
      "Click Change volume and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "audio-volume",
  },
  {
    id: "change-audio-speed",
    slug: "change-audio-speed",
    title: "Change Audio Speed",
    shortTitle: "Faster or slower",
    description:
      "Speed up or slow down a recording. The pitch stays the same unless you want it to change.",
    accept: SOUND,
    multiple: true,
    ordered: false,
    actionLabel: "Change speed",
    seoTitle: "Change Audio Speed Without Changing Pitch Free",
    seoDescription:
      "Speed up a lecture or slow down a song from 0.5x to 3x and keep the pitch. Runs in your browser, nothing is uploaded.",
    seoHowTo: [
      "Add your sounds.",
      "Pick the speed.",
      "Click Change speed and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "audio-speed",
  },
  {
    id: "remove-silence",
    slug: "remove-silence",
    title: "Remove Silence",
    shortTitle: "Cut long pauses",
    description:
      "Cut the long pauses out of a recording, and the quiet start and end.",
    accept: SOUND,
    multiple: true,
    ordered: false,
    actionLabel: "Remove silence",
    seoTitle: "Remove Silence From Audio Free — No Upload",
    seoDescription:
      "Shorten long pauses in podcasts, lectures and voice notes automatically. Runs in your browser, nothing is uploaded.",
    seoHowTo: [
      "Add your recordings.",
      "Pick how long a pause may be.",
      "Click Remove silence and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "audio-silence",
  },
  {
    id: "reverse-audio",
    slug: "reverse-audio",
    title: "Reverse Audio",
    shortTitle: "Play it backwards",
    description:
      "Play a song or recording backwards and save it.",
    accept: SOUND,
    multiple: true,
    ordered: false,
    actionLabel: "Reverse audio",
    seoTitle: "Reverse Audio Online Free — No Upload",
    seoDescription:
      "Turn an MP3, M4A or WAV backwards in your browser and save it as MP3, M4A or WAV. Nothing is uploaded.",
    seoHowTo: [
      "Add your sounds.",
      "Choose the file type.",
      "Click Reverse audio and download.",
    ],
    showInNav: true,
    kind: "media",
    ui: "audio-reverse",
  },
];

export function getTool(slug: string): ToolDefinition | undefined {
  return TOOLS.find((tool) => tool.slug === slug);
}
