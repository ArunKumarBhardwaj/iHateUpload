import type { GifStrength } from "@/lib/gif/compress";
import type { VideoShape } from "@/lib/media-tools/audio-video-plan";
import { markupReady, type MarkupOptions } from "@/lib/markup/model";
import { TIFF_DEFAULTS, type TiffOptions } from "@/lib/tiff/settings";
import { batesReady } from "@/lib/bates";
import type { ScanFilter, ScanPageEdit, ScanPageSize } from "@/lib/scan/types";
import type { SummaryLength } from "@/lib/summarize/summary";
import type { FlipMode } from "@/lib/page-ops";
import type { InvertEngine, InvertMode, OrganizeEntry } from "@/lib/page-tools/types";
import { DEFAULT_FLATTEN, DEFAULT_STRIP, type FlattenSettings } from "@/lib/page-tools/flatten";
import { DEFAULT_RESIZE, type ResizeSettings } from "@/lib/page-tools/resize";
import { DEFAULT_NUP, type NupSettings } from "@/lib/page-tools/nup";
import { DEFAULT_PDF_ZIP, type PdfZipSettings } from "@/lib/pdf-zip";
import type { MixLeftover } from "@/lib/page-tools/alternate-mix";
import { RESERVED_INFO_KEYS } from "@/lib/pdf-meta";
import type { PiiCategory } from "@/lib/pii-detect";
import type { DocConvertOptions } from "@/lib/doc-render/options";
import { defaultDocOptions } from "@/lib/doc-render/options";
import type { ToolDefinition } from "@/lib/tools";
import type { FieldValue } from "@/lib/fill-form";
import type { ZipLevel } from "@/lib/file-tools/zip";
import {
  IMAGE_DEFAULTS,
  imageOptionsReady,
  type ImageToolOptions,
} from "@/lib/image-tools/settings";
import {
  MEDIA_DEFAULTS,
  isMediaToolOptions,
  isMediaUi,
  mediaOptionsReady,
  type MediaToolOptions,
} from "@/lib/media-tools/settings";
import { DEFAULT_BOOKLET, type BookletSettings } from "@/lib/page-tools/booklet";
import { DEFAULT_MARGINS, type MarginSettings } from "@/lib/page-tools/margins";

export type CompressLevel = "light" | "medium" | "heavy";

/** One signature, initials, or stamp on a page. Text stamps stay real PDF text. */
export type SignPlacement = PageBox & {
  id: string;
  /** PNG of the signature. Empty for text stamps. */
  dataUrl?: string;
  /** Date or other typed stamp, drawn as vector text. */
  text?: string;
  color?: string;
};

export type RatioBox = {
  x: number;
  y: number;
  w: number;
  h: number;
};

/** Ratios of the page box. Origin is top-left in the UI; processors flip Y. */
export type PageBox = RatioBox & {
  pageIndex: number;
};

export type RedactFinding = PageBox & {
  id: string;
  category: PiiCategory;
  /** What was matched, shown in the review list only. */
  text: string;
  accepted: boolean;
};

export type EditFontFamily = "helvetica" | "times" | "courier";
export type EditAlign = "left" | "center" | "right";

export type EditMarkKind = "text" | "image" | "highlight" | "rect";

type EditMarkBase = PageBox & {
  id: string;
};

export type EditMark =
  | (EditMarkBase & {
      kind: "text";
      text: string;
      /** Fraction of page height. */
      fontSize: number;
      color: string;
      /** Replace the original line: its glyphs are removed, then this text is drawn. */
      cover: boolean;
      family?: EditFontFamily;
      bold?: boolean;
      italic?: boolean;
      align?: EditAlign;
    })
  | (EditMarkBase & { kind: "image"; dataUrl: string })
  | (EditMarkBase & { kind: "highlight"; color: string })
  | (EditMarkBase & { kind: "rect"; color: string; fill: boolean });

export type AnnotatePosition =
  | "center"
  | "diagonal"
  | "header"
  | "footer"
  | "tl"
  | "tr"
  | "bl"
  | "br";

export type SplitMode =
  | "pages"
  | "ranges"
  | "fixed"
  | "select"
  | "half"
  | "size"
  | "bookmarks"
  | "text"
  | "smart";

export type PdfImageDpi = 72 | 150 | 300 | 600;

export type PdfImageFormat = "jpg" | "png" | "webp";

export type JpegQuality = "small" | "balanced" | "best";

/** Editable text flows like Word; exact pins every block in a text box (still editable); picture keeps each page as an image. */
export type PdfToWordMode = "editable" | "exact" | "picture";

export type PdfToExcelLayout = "tables" | "pages" | "one";

export type NumberFormat = "n" | "page" | "n-of" | "page-of" | "roman";

export type NumberSize = "small" | "medium" | "large";

export type WatermarkSize = "small" | "medium" | "large" | "fit";

export type WatermarkLayout = "single" | "tiled";

export type ToolOptions =
  | { kind: "none" }
  | ({ kind: "convert-doc" } & DocConvertOptions)
  | { kind: "password"; password: string }
  /** Extract ZIP and Extract RAR: empty unless the archive is locked. */
  | { kind: "archive-password"; password: string }
  | { kind: "password-confirm"; password: string }
  | {
      kind: "protect";
      password: string;
      /** Empty: derived (same as the open password, or random when anything is locked). */
      ownerPassword: string;
      allowPrint: boolean;
      allowCopy: boolean;
      allowEdit: boolean;
      allowAnnotate: boolean;
    }
  | {
      kind: "unlock";
      password: string;
      /** What the file itself said when it was loaded; "unknown" until probed. */
      lock: "unknown" | "open" | "restricted" | "password";
    }
  | {
      kind: "extract-images";
      /** Hide pictures whose shorter side is under this many pixels. */
      minEdge: number;
      /** Ids the person unticked. */
      excluded: string[];
    }
  | { kind: "extract-text"; ocr: boolean; language: string }
  | {
      kind: "rotate";
      /** 0 only flips. */
      degrees: 0 | 90 | 180 | 270;
      /** Mirrors the pages after the turn. Text stays vector. */
      flip: FlipMode;
      /** Empty or "all" turns every page. */
      range: string;
      /** Extra clockwise turn for single pages (zero-based), on top of `degrees`. */
      perPage: Record<number, 0 | 90 | 180 | 270>;
    }
  | {
      kind: "split";
      mode: SplitMode;
      /** Ranges mode: one file per comma part, like `1-3, 4-6, 7-`. */
      ranges: string;
      /** Fixed mode: a new file every this many pages. */
      everyN?: number;
      /** Select mode: the pages to pull out, like `2, 5-7`. */
      pick?: string;
      /** Ranges and Select modes: put everything in one PDF instead of one file per part. */
      merge?: boolean;
      maxMb: number;
      /** Bookmarks mode: 1 cuts at top-level items only. */
      bookmarkDepth: number;
      /** Bookmarks mode: indexes (at this depth) the user switched off. */
      bookmarkOff: number[];
      /** Text mode: start a new file at every page that matches. */
      phrase: string;
      regex: boolean;
      matchCase: boolean;
      wholeWord: boolean;
      /** Smart mode: found document starts switched off, near misses switched on, page numbers zero-based. */
      smartOff: number[];
      smartOn: number[];
      /** Smart mode: leave blank separator sheets out. */
      dropBlank: boolean;
    }
  | {
      kind: "pdf-image";
      /** Older sessions may still hold 144; any number renders. */
      dpi: PdfImageDpi;
      format: PdfImageFormat;
      /** Only shapes JPG output. */
      quality: JpegQuality;
      /** Empty or "all" converts every page. */
      range: string;
    }
  | TiffOptions
  | { kind: "pdf-to-word"; mode: PdfToWordMode; language: string; embedFonts: boolean }
  | {
      kind: "pdf-to-pptx";
      /** Native text boxes, tables and shapes, or one picture per slide. */
      mode: "editable" | "picture";
      size: "match" | "16:9" | "4:3";
      language: string;
      /** Empty or "all" converts every page. */
      range: string;
    }
  | {
      kind: "pdf-to-html";
      /** Flowing semantic page, every block pinned where it was, or page picture plus invisible text. */
      mode: "reflow" | "exact" | "picture";
      /** One self-contained .html, or a .zip with index.html and images/. */
      output: "html" | "zip";
      language: string;
      /** Empty or "all" converts every page. */
      range: string;
    }
  | {
      kind: "pdf-to-markdown";
      /** One .md with pictures left out, or a .zip with index.md and images/. */
      output: "md" | "zip";
      language: string;
      /** Empty or "all" converts every page. */
      range: string;
    }
  | {
      kind: "pdf-to-epub";
      /** Empty takes the PDF's own. */
      title: string;
      author: string;
      /** The first page as the book's cover. */
      cover: boolean;
      language: string;
      /** Empty or "all" converts every page. */
      range: string;
    }
  | {
      kind: "pdf-to-excel";
      layout: PdfToExcelLayout;
      /** Excel workbook, or one CSV per sheet. */
      format: "xlsx" | "csv";
      /** Put the text outside the tables on a "Text" sheet. */
      includeText: boolean;
      /** Numbers and dates become real cells. */
      typed: boolean;
      /** Fills, borders and bold from the PDF. */
      formatting: boolean;
      /** Freeze the header and add a filter. */
      freezeFilter: boolean;
      /** Join a table that runs over pages. */
      joinPages: boolean;
      language: string;
      /** Empty or "all" reads every page. */
      range: string;
    }
  | { kind: "organize"; entries: OrganizeEntry[] }
  | { kind: "resize"; maxEdge: number }
  | { kind: "compress"; level: CompressLevel; targetKb: number | null }
  | {
      kind: "extract";
      range: string;
      pageCount: number;
      /** One PDF per page instead of one PDF with every picked page. */
      separate?: boolean;
    }
  | { kind: "sign"; placements: SignPlacement[] }
  | MarkupOptions
  | {
      kind: "fill-form";
      /** Field name -> what the person typed or picked. Untouched fields are absent. */
      values: Record<string, FieldValue>;
      output: "editable" | "flatten";
      /** Fillable fields found; null while the PDF is still being read. */
      fieldCount: number | null;
      /** Labels of required fields that are still empty. */
      missing: string[];
    }
  | { kind: "edit"; marks: EditMark[] }
  | {
      kind: "crop";
      /** Shared box, ratios of the page as shown. */
      box: PageBox;
      /** Own box per page, used when `applyAll` is off. */
      perPage: Record<number, RatioBox>;
      applyAll: boolean;
    }
  | {
      kind: "redact";
      /** Boxes drawn by hand. */
      boxes: PageBox[];
      /** What the scan found. Only the accepted ones are burned out. */
      findings: RedactFinding[];
      /** Words or /regex/ lines the scan also looks for. */
      custom: string;
      /** Clear title, author and the rest from the result. */
      stripMeta: boolean;
      /** Drop invisible text layers from pages left as they are. */
      removeHidden: boolean;
    }
  | { kind: "compare"; pageIndex: number }
  | {
      kind: "header-footer";
      left: string;
      center: string;
      right: string;
      band: "header" | "footer" | "both";
      fontSize: number;
      color: string;
      bold: boolean;
      /** Points in from the page edge. */
      margin: number;
      /** Empty or "all" stamps every page. */
      range: string;
      skipFirst: boolean;
    }
  | { kind: "insert-blank"; afterPage: number }
  | ({ kind: "flatten" } & FlattenSettings)
  | { kind: "invert"; mode: InvertMode; engine: InvertEngine; dpi: number; keepHues: boolean }
  | ({ kind: "nup" } & NupSettings)
  | ({ kind: "pdf-to-zip"; zipName: string } & PdfZipSettings)
  | { kind: "pdf-to-pdfa"; level: "1b" | "2b" | "3b" }
  | {
      kind: "alternate-mix";
      /** Pages each file gives per turn, by file id. Missing means 1. */
      take: Record<string, number>;
      /** Ids of files read last page first. */
      reverse: string[];
      leftover: MixLeftover;
    }
  | ({ kind: "page-size" } & ResizeSettings)
  | {
      kind: "annotate";
      variant: "watermark" | "numbers";
      text: string;
      opacity: number;
      rotation: number;
      position: AnnotatePosition;
      /** The next four only shape page numbers. */
      numberFormat: NumberFormat;
      startAt: number;
      skipFirst: boolean;
      numberSize: NumberSize;
      /** Bates numbering: PREFIX + padded counter + SUFFIX, running on across every file. */
      bates: boolean;
      batesPrefix: string;
      batesSuffix: string;
      batesDigits: number;
      /** Points; Bates only. */
      batesSize: number;
      /** Points in from the page edge; Bates only. */
      margin: number;
      /** White box behind the number so it reads on dark artwork. */
      batesPlate: boolean;
      /** The next five only shape watermarks. */
      size: WatermarkSize;
      color: string;
      layout: WatermarkLayout;
      /** Empty or "all" stamps every page. */
      range: string;
    }
  | {
      kind: "metadata";
      /** Id of the file these fields were read from; "" until they are. */
      sourceId: string;
      title: string;
      author: string;
      subject: string;
      keywords: string;
      creator: string;
      producer: string;
      /** `YYYY-MM-DDTHH:mm`, local time; "" removes the date. */
      created: string;
      modified: string;
      custom: { key: string; value: string }[];
      xmp: "update" | "remove";
    }
  | { kind: "ocr"; language: string; output: OcrOutput; skipTextPages: boolean }
  | { kind: "ask"; question: string }
  | {
      kind: "summarize";
      length: SummaryLength;
      /** "auto" for the document's own language, or a code from TARGET_LANGUAGES. */
      language: string;
      mode: "server" | "own";
      key: string;
      range: string;
    }
  | {
      kind: "translate";
      /** Language code from TARGET_LANGUAGES. */
      target: string;
      /** Our server's key, or the person's own key sent straight to Google. */
      mode: "server" | "own";
      key: string;
      range: string;
    }
  | {
      kind: "scan";
      filter: ScanFilter;
      brightness: number;
      contrast: number;
      pageSize: ScanPageSize;
      searchable: boolean;
      language: string;
      /** Per photo, by file id. */
      pages: Record<string, ScanPageEdit>;
    }
  | { kind: "image-crop"; box: RatioBox }
  | {
      kind: "image-turn";
      degrees: 0 | 90 | 180 | 270;
      flipH: boolean;
      flipV: boolean;
    }
  | { kind: "target-kb"; maxKb: number }
  | { kind: "photo-metadata" }
  | ImageToolOptions
  | MediaToolOptions
  | { kind: "delete-pages"; range: string; pageCount: number }
  | ({ kind: "booklet" } & BookletSettings)
  | ({ kind: "margins" } & MarginSettings)
  | { kind: "change-password"; currentPassword: string; password: string }
  | { kind: "create-zip"; name: string; level: ZipLevel }
  | { kind: "checksum"; expected: string }
  | { kind: "palette"; count: 4 | 6 | 8 | 10 }
  | { kind: "trace"; colours: "bw" | 4 | 8 | 16 }
  | { kind: "split-csv"; rows: number }
  | { kind: "merge-csv"; fileColumn: boolean }
  | { kind: "audio-video"; shape: VideoShape }
  | { kind: "compress-gif"; strength: GifStrength; scale: number; dropFrames: boolean }
  | { kind: "add-audio"; keep: boolean; loop: boolean }
  | { kind: "burn-subtitles"; size: "small" | "medium" | "large"; place: "bottom" | "top"; look: "outline" | "box" }
  /** `percent` 0 means the exact `width`. */
  | { kind: "resize-gif"; percent: number; width: number }
  | { kind: "gif-speed"; speed: number }
  | { kind: "reverse-gif"; boomerang: boolean }
  | { kind: "rotate-gif"; degrees: 0 | 90 | 180 | 270; flip: "none" | "mirror" | "upside-down" };

const BATES_DEFAULTS = {
  bates: false,
  batesPrefix: "ABC",
  batesSuffix: "",
  batesDigits: 6,
  batesSize: 9,
  margin: 28,
  batesPlate: false,
};

export const DEFAULT_PAGE_BOX: PageBox = {
  pageIndex: 0,
  x: 0.62,
  y: 0.72,
  w: 0.32,
  h: 0.16,
};

export const DEFAULT_RATIO_BOX: RatioBox = {
  x: 0.08,
  y: 0.08,
  w: 0.84,
  h: 0.84,
};

/** The whole page: a fresh crop starts with zero margins. */
export const DEFAULT_CROP_BOX: PageBox = {
  pageIndex: 0,
  x: 0,
  y: 0,
  w: 1,
  h: 1,
};

export const DEFAULT_EDIT_BOX: PageBox = {
  pageIndex: 0,
  x: 0.12,
  y: 0.18,
  w: 0.34,
  h: 0.038,
};

export const EDIT_FONT_SM = 0.018;
export const EDIT_FONT_MD = 0.028;
export const EDIT_FONT_LG = 0.044;

export const EDIT_INK = [
  "#14161c",
  "#d61f3a",
  "#0f766e",
  "#1d4ed8",
  "#ffffff",
] as const;

export const EDIT_HIGHLIGHT = [
  "#f5d76e",
  "#86efac",
  "#7dd3fc",
  "#f9a8d4",
] as const;

export function newEditId() {
  return crypto.randomUUID();
}

export function newTextMark(
  pageIndex: number,
  x = DEFAULT_EDIT_BOX.x,
  y = DEFAULT_EDIT_BOX.y,
  extra?: {
    w?: number;
    h?: number;
    text?: string;
    fontSize?: number;
    cover?: boolean;
  },
): EditMark {
  return {
    id: newEditId(),
    kind: "text",
    pageIndex,
    x,
    y,
    w: extra?.w ?? DEFAULT_EDIT_BOX.w,
    h: extra?.h ?? DEFAULT_EDIT_BOX.h,
    text: extra?.text ?? "",
    fontSize: extra?.fontSize ?? EDIT_FONT_MD,
    color: EDIT_INK[0],
    cover: extra?.cover ?? false,
  };
}

export function newImageMark(
  pageIndex: number,
  dataUrl: string,
): EditMark {
  return {
    id: newEditId(),
    kind: "image",
    pageIndex,
    x: 0.14,
    y: 0.16,
    w: 0.32,
    h: 0.22,
    dataUrl,
  };
}

export function newHighlightMark(box: PageBox, color = EDIT_HIGHLIGHT[0]): EditMark {
  return { id: newEditId(), kind: "highlight", color, ...box };
}

export function newRectMark(box: PageBox, color = EDIT_INK[0]): EditMark {
  return { id: newEditId(), kind: "rect", color, fill: false, ...box };
}

export function signPlacementReady(p: SignPlacement): boolean {
  if (p.w <= 0.02 || p.h <= 0.01) return false;
  return Boolean(p.text?.trim()) || Boolean(p.dataUrl?.startsWith("data:"));
}

export function editMarkReady(mark: EditMark): boolean {
  if (mark.kind === "text") {
    if (mark.w <= 0.02 || mark.h <= 0.012) return false;
    return mark.cover || mark.text.trim().length > 0;
  }
  if (mark.w <= 0.04 || mark.h <= 0.04) return false;
  if (mark.kind === "image") return mark.dataUrl.startsWith("data:");
  return true;
}

export const ANNOTATE_POSITIONS: {
  id: AnnotatePosition;
  title: string;
}[] = [
  { id: "diagonal", title: "Diagonal" },
  { id: "center", title: "Center" },
  { id: "header", title: "Header" },
  { id: "footer", title: "Footer" },
  { id: "tl", title: "Top left" },
  { id: "tr", title: "Top right" },
  { id: "bl", title: "Bottom left" },
  { id: "br", title: "Bottom right" },
];

export function pageBoxToPdf(
  box: PageBox,
  pageWidth: number,
  pageHeight: number,
) {
  return {
    x: pageWidth * box.x,
    y: pageHeight * (1 - box.y - box.h),
    width: pageWidth * box.w,
    height: pageHeight * box.h,
  };
}

export type OcrOutput = "pdf" | "text" | "both";

export const OCR_LANGUAGES = [
  { id: "eng", title: "English" },
  { id: "hin", title: "Hindi" },
  { id: "eng+hin", title: "English + Hindi" },
  { id: "spa", title: "Spanish" },
  { id: "fra", title: "French" },
  { id: "deu", title: "German" },
  { id: "por", title: "Portuguese" },
  { id: "ita", title: "Italian" },
  { id: "ara", title: "Arabic" },
  { id: "ben", title: "Bengali" },
  { id: "chi_sim", title: "Chinese" },
] as const;

export const OCR_OUTPUTS: { id: OcrOutput; title: string }[] = [
  { id: "pdf", title: "Searchable PDF" },
  { id: "text", title: "Text file" },
  { id: "both", title: "PDF + text" },
];

export const RESIZE_PRESETS = [1920, 1280, 800, 640] as const;
export const RESIZE_MIN = 16;
export const RESIZE_MAX = 10000;

export const TARGET_KB_PRESETS = [50, 100, 200, 500, 1024] as const;
export const TARGET_KB_MIN = 20;
export const TARGET_KB_MAX = 8192;

export const PDF_TARGET_KB_PRESETS = [100, 200, 500, 1024, 2048, 5120] as const;
export const PDF_TARGET_KB_MAX = 102400;

export const COMPRESS_LEVELS: {
  id: CompressLevel;
  title: string;
  result: string;
  use: string;
  recommended?: boolean;
}[] = [
  {
    id: "light",
    title: "Light",
    result: "Print-sharp images",
    use: "Contracts, CVs, anything you might print",
    recommended: true,
  },
  {
    id: "medium",
    title: "Medium",
    result: "Smaller for email",
    use: "Photo-heavy PDFs and scans",
  },
  {
    id: "heavy",
    title: "Smallest",
    result: "Maximum shrink",
    use: "Upload portals with tight limits",
  },
];

/**
 * Tidies what people type for pages: en and em dashes become hyphens, spaces
 * around a dash go (`1 - 3` is one range, not pages 1 and 3) and "to" works
 * as a dash.
 */
export function normalisePageText(range: string): string {
  return range
    .toLowerCase()
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/\s+to\s+/g, "-")
    .replace(/\s*-\s*/g, "-")
    .trim();
}

/**
 * `1-3, 7, 9-` → zero-based indices in document order. A trailing dash runs to
 * the last page and a leading one starts at page 1. A range that runs past the
 * end is cut at the last page, as iLovePDF does; one that starts past the end
 * is ignored. The result is empty when nothing valid remains.
 */
export function parsePageRange(range: string, pageCount: number): number[] {
  if (pageCount < 1) return [];
  const trimmed = normalisePageText(range);
  if (trimmed === "all") {
    return Array.from({ length: pageCount }, (_, index) => index);
  }

  const seen = new Set<number>();
  const pages: number[] = [];
  for (const part of trimmed.split(/[,;\s]+/)) {
    const span = spanOf(part, pageCount);
    if (!span) continue;
    for (let page = span.from; page <= span.to; page++) {
      const index = page - 1;
      if (seen.has(index)) continue;
      seen.add(index);
      pages.push(index);
    }
  }
  return pages.sort((a, b) => a - b);
}

/** One token (`3`, `2-5`, `7-`, `-4`, `all`) as one-based pages, clamped to the file. */
function spanOf(part: string, pageCount: number): { from: number; to: number } | null {
  if (!part) return null;
  if (part === "all") return { from: 1, to: pageCount };
  const match = /^(\d*)-?(\d*)$/.exec(part);
  if (!match || (!match[1] && !match[2])) return null;
  const dashed = part.includes("-");
  const a = match[1] ? Number(match[1]) : 1;
  const b = match[2] ? Number(match[2]) : dashed ? pageCount : a;
  const from = Math.max(1, Math.min(a, b));
  const to = Math.min(pageCount, Math.max(a, b));
  return from > pageCount || to < 1 || from > to ? null : { from, to };
}

/** Zero-based indices back to short text: `[1, 4, 5, 6]` → `2, 5-7`. */
export function formatPageList(indices: readonly number[]): string {
  const sorted = [...new Set(indices)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const start = sorted[i];
    while (i + 1 < sorted.length && sorted[i + 1] === sorted[i] + 1) i++;
    parts.push(start === sorted[i] ? `${start + 1}` : `${start + 1}-${sorted[i] + 1}`);
  }
  return parts.join(", ");
}

/** Blank or "all" is every page; anything else must name at least one page. */
export function resolvePageRange(range: string, pageCount: number): number[] {
  const pages = parsePageRange(range.trim() === "" ? "all" : range, pageCount);
  if (pages.length === 0) {
    throw new Error(`Enter pages between 1 and ${pageCount}, like 1-3, 7.`);
  }
  return pages;
}

/**
 * `1-3, 4-6, 7-` → one list of zero-based indices per comma part, in the order
 * typed. Parts with nothing valid in them are dropped.
 */
export function parseRangeGroups(range: string, pageCount: number): number[][] {
  return normalisePageText(range)
    .split(/[,;]+/)
    .map((part) => parsePageRange(part, pageCount))
    .filter((group) => group.length > 0);
}

export type SplitTab = "range" | "pages" | "size" | "smart";

/** The four tabs of the split panel, as iLovePDF lays them out, plus our Smart extras. */
export const SPLIT_TABS: { id: SplitTab; title: string; modes: { id: SplitMode; title: string }[] }[] = [
  {
    id: "range",
    title: "Range",
    modes: [
      { id: "ranges", title: "Custom" },
      { id: "fixed", title: "Fixed" },
      { id: "half", title: "In half" },
    ],
  },
  {
    id: "pages",
    title: "Pages",
    modes: [
      { id: "pages", title: "Extract all pages" },
      { id: "select", title: "Select pages" },
    ],
  },
  { id: "size", title: "Size", modes: [{ id: "size", title: "By size" }] },
  {
    id: "smart",
    title: "Smart",
    modes: [
      { id: "smart", title: "Find documents" },
      { id: "bookmarks", title: "Bookmarks" },
      { id: "text", title: "By text" },
    ],
  },
];

export function splitTabOf(mode: SplitMode): SplitTab {
  return SPLIT_TABS.find((tab) => tab.modes.some((m) => m.id === mode))?.id ?? "pages";
}

/** Every split mode with its label, flat. */
export const SPLIT_MODES: { id: SplitMode; title: string }[] = SPLIT_TABS.flatMap((tab) => tab.modes);

export const PDF_IMAGE_DPIS: { id: PdfImageDpi; title: string }[] = [
  { id: 72, title: "72 DPI" },
  { id: 150, title: "150 DPI" },
  { id: 300, title: "300 DPI" },
  { id: 600, title: "600 DPI" },
];

export const WATERMARK_SIZES: { id: WatermarkSize; title: string }[] = [
  { id: "small", title: "Small" },
  { id: "medium", title: "Medium" },
  { id: "large", title: "Large" },
  { id: "fit", title: "Fit page" },
];

export const WATERMARK_COLORS = [
  "#6b7280",
  "#14161c",
  "#d61f3a",
  "#1d4ed8",
  "#0f766e",
] as const;

export const WATERMARK_ROTATIONS = [0, 45, -45] as const;

export const NUMBER_FORMATS: { id: NumberFormat; title: string }[] = [
  { id: "n-of", title: "1 / N" },
  { id: "n", title: "1" },
  { id: "page", title: "Page 1" },
  { id: "page-of", title: "Page 1 of N" },
  { id: "roman", title: "i" },
];

export const NUMBER_SIZES: { id: NumberSize; title: string; points: number }[] = [
  { id: "small", title: "Small", points: 9 },
  { id: "medium", title: "Medium", points: 11 },
  { id: "large", title: "Large", points: 14 },
];

/**
 * Options carry their own kind, so `tool.ui` is only read here. Everything
 * downstream switches on the options themselves and cannot drift from the tool.
 */
export function initialOptions(ui: ToolDefinition["ui"]): ToolOptions {
  if (isMediaUi(ui)) return MEDIA_DEFAULTS[ui];
  switch (ui) {
    case "none":
      return { kind: "none" };
    case "md-to-pdf":
      return { kind: "convert-doc", ...defaultDocOptions("markdown") };
    case "excel-to-pdf":
      return { kind: "convert-doc", ...defaultDocOptions("excel") };
    case "csv-to-pdf":
      return { kind: "convert-doc", ...defaultDocOptions("csv") };
    case "html-to-pdf":
      return { kind: "convert-doc", ...defaultDocOptions("html") };
    case "epub-to-pdf":
      return { kind: "convert-doc", ...defaultDocOptions("epub") };
    case "pptx-to-pdf":
      return { kind: "convert-doc", ...defaultDocOptions("pptx") };
    case "password":
      return { kind: "password", password: "" };
    case "archive-password":
      return { kind: "archive-password", password: "" };
    case "password-confirm":
      return { kind: "password-confirm", password: "" };
    case "rotate":
      return { kind: "rotate", degrees: 0, flip: "none", range: "", perPage: {} };
    case "split":
      return {
        kind: "split",
        mode: "pages",
        ranges: "",
        everyN: 2,
        pick: "",
        merge: false,
        maxMb: 5,
        bookmarkDepth: 1,
        bookmarkOff: [],
        phrase: "",
        regex: false,
        matchCase: false,
        wholeWord: false,
        smartOff: [],
        smartOn: [],
        dropBlank: true,
      };
    case "pdf-image":
      return {
        kind: "pdf-image",
        dpi: 150,
        range: "",
        format: "jpg",
        quality: "balanced",
      };
    case "pdf-png":
      return {
        kind: "pdf-image",
        dpi: 150,
        range: "",
        format: "png",
        quality: "balanced",
      };
    case "pdf-to-word":
      return { kind: "pdf-to-word", mode: "editable", language: "eng", embedFonts: true };
    case "pdf-to-html":
      return { kind: "pdf-to-html", mode: "reflow", output: "html", language: "eng", range: "" };
    case "pdf-to-markdown":
      return { kind: "pdf-to-markdown", output: "md", language: "eng", range: "" };
    case "pdf-to-epub":
      return { kind: "pdf-to-epub", title: "", author: "", cover: true, language: "eng", range: "" };
    case "pdf-to-pptx":
      return { kind: "pdf-to-pptx", mode: "editable", size: "match", language: "eng", range: "" };
    case "pdf-to-excel":
      return {
        kind: "pdf-to-excel",
        layout: "tables",
        format: "xlsx",
        includeText: true,
        typed: true,
        formatting: true,
        freezeFilter: true,
        joinPages: true,
        language: "eng",
        range: "",
      };
    case "organize":
      return { kind: "organize", entries: [] };
    case "resize":
      return { kind: "resize", maxEdge: 1280 };
    case "compress":
      return { kind: "compress", level: "light", targetKb: null };
    case "extract":
      return { kind: "extract", range: "", pageCount: 0, separate: false };
    case "sign":
      return { kind: "sign", placements: [] };
    case "markup":
      return { kind: "markup", marks: [], author: "", output: "comments" };
    case "create":
      return { kind: "none" };
    case "fill-form":
      return { kind: "fill-form", values: {}, output: "editable", fieldCount: null, missing: [] };
    case "edit":
      return { kind: "edit", marks: [] };
    case "crop":
      return {
        kind: "crop",
        box: { ...DEFAULT_CROP_BOX },
        perPage: {},
        applyAll: true,
      };
    case "redact":
      return {
        kind: "redact",
        boxes: [],
        findings: [],
        custom: "",
        stripMeta: true,
        removeHidden: true,
      };
    case "compare":
      return { kind: "compare", pageIndex: 0 };
    case "header-footer":
      return {
        kind: "header-footer",
        left: "",
        center: "{page} / {pages}",
        right: "",
        band: "both",
        fontSize: 10,
        color: "#333338",
        bold: false,
        margin: 24,
        range: "",
        skipFirst: false,
      };
    case "protect":
      return {
        kind: "protect",
        password: "",
        ownerPassword: "",
        allowPrint: true,
        allowCopy: true,
        allowEdit: true,
        allowAnnotate: true,
      };
    case "unlock":
      return { kind: "unlock", password: "", lock: "unknown" };
    case "extract-images":
      return { kind: "extract-images", minEdge: 0, excluded: [] };
    case "extract-text":
      return { kind: "extract-text", ocr: true, language: "eng" };
    case "insert-blank":
      return { kind: "insert-blank", afterPage: 1 };
    case "invert":
      return { kind: "invert", mode: "invert", engine: "vector", dpi: 150, keepHues: true };
    case "nup":
      return { kind: "nup", ...DEFAULT_NUP };
    case "pdf-to-zip":
      return { kind: "pdf-to-zip", zipName: "pdfs", ...DEFAULT_PDF_ZIP };
    case "pdfa":
      return { kind: "pdf-to-pdfa", level: "2b" };
    case "alternate-mix":
      return { kind: "alternate-mix", take: {}, reverse: [], leftover: "append" };
    case "flatten":
      return { kind: "flatten", ...DEFAULT_FLATTEN, strip: { ...DEFAULT_STRIP } };
    case "page-size":
      return { kind: "page-size", ...DEFAULT_RESIZE };
    case "watermark":
      return {
        kind: "annotate",
        variant: "watermark",
        text: "CONFIDENTIAL",
        opacity: 0.3,
        rotation: -45,
        position: "center",
        numberFormat: "n-of",
        startAt: 1,
        skipFirst: false,
        numberSize: "medium",
        ...BATES_DEFAULTS,
        size: "medium",
        color: WATERMARK_COLORS[0],
        layout: "single",
        range: "",
      };
    case "bates-numbering":
      return {
        kind: "annotate",
        variant: "numbers",
        text: "",
        opacity: 1,
        rotation: 0,
        position: "br",
        numberFormat: "n",
        startAt: 1,
        skipFirst: false,
        numberSize: "medium",
        ...BATES_DEFAULTS,
        bates: true,
        size: "medium",
        color: "#14161c",
        layout: "single",
        range: "",
      };
    case "page-numbers":
      return {
        kind: "annotate",
        variant: "numbers",
        text: "",
        opacity: 0.9,
        rotation: 0,
        position: "footer",
        numberFormat: "n-of",
        startAt: 1,
        skipFirst: false,
        numberSize: "medium",
        ...BATES_DEFAULTS,
        size: "medium",
        color: WATERMARK_COLORS[0],
        layout: "single",
        range: "",
      };
    case "metadata":
      return {
        kind: "metadata",
        sourceId: "",
        title: "",
        author: "",
        subject: "",
        keywords: "",
        creator: "",
        producer: "",
        created: "",
        modified: "",
        custom: [],
        xmp: "update",
      };
    case "ocr":
      return {
        kind: "ocr",
        language: "eng",
        output: "pdf",
        skipTextPages: true,
      };
    case "ask":
      return { kind: "ask", question: "" };
    case "translate":
      return { kind: "translate", target: "es", mode: "server", key: "", range: "" };
    case "summarize":
      return { kind: "summarize", length: "standard", language: "auto", mode: "server", key: "", range: "" };
    case "scan":
      return {
        kind: "scan",
        filter: "document",
        brightness: 0,
        contrast: 0,
        pageSize: "a4",
        searchable: true,
        language: "eng",
        pages: {},
      };
    case "image-crop":
      return { kind: "image-crop", box: { ...DEFAULT_RATIO_BOX } };
    case "image-turn":
      return { kind: "image-turn", degrees: 90, flipH: false, flipV: false };
    case "target-kb":
      return { kind: "target-kb", maxKb: 200 };
    case "pdf-webp":
      return {
        kind: "pdf-image",
        dpi: 150,
        range: "",
        format: "webp",
        quality: "balanced",
      };
    case "pdf-tiff":
      return TIFF_DEFAULTS;
    case "text-to-pdf":
      return { kind: "convert-doc", ...defaultDocOptions("text") };
    case "photo-metadata":
      return { kind: "photo-metadata" };
    case "image-redact":
    case "image-watermark":
    case "image-join":
    case "image-split":
    case "image-batch":
    case "image-convert":
    case "svg-png":
    case "image-pdf":
    case "image-cutout":
    case "photo-editor":
    case "screenshot-studio":
    case "image-round":
    case "image-mono":
    case "gif":
    case "social":
      return IMAGE_DEFAULTS[ui];
    case "delete-pages":
      return { kind: "delete-pages", range: "", pageCount: 0 };
    case "booklet":
      return { kind: "booklet", ...DEFAULT_BOOKLET };
    case "margins":
      return { kind: "margins", ...DEFAULT_MARGINS };
    case "change-password":
      return { kind: "change-password", currentPassword: "", password: "" };
    case "create-zip":
      return { kind: "create-zip", name: "archive", level: 6 };
    case "checksum":
      return { kind: "checksum", expected: "" };
    case "palette":
      return { kind: "palette", count: 6 };
    case "trace":
      return { kind: "trace", colours: 8 };
    case "split-csv":
      return { kind: "split-csv", rows: 1000 };
    case "merge-csv":
      return { kind: "merge-csv", fileColumn: false };
    case "audio-video":
      return { kind: "audio-video", shape: "picture" };
    case "compress-gif":
      return { kind: "compress-gif", strength: "medium", scale: 100, dropFrames: false };
    case "add-audio":
      return { kind: "add-audio", keep: false, loop: true };
    case "burn-subtitles":
      return { kind: "burn-subtitles", size: "medium", place: "bottom", look: "outline" };
    case "resize-gif":
      return { kind: "resize-gif", percent: 50, width: 480 };
    case "gif-speed":
      return { kind: "gif-speed", speed: 2 };
    case "reverse-gif":
      return { kind: "reverse-gif", boomerang: false };
    case "rotate-gif":
      return { kind: "rotate-gif", degrees: 90, flip: "none" };
  }
}

/**
 * Whether the options are complete enough to run. `confirmPassword` is the
 * retyped value from the form; only `password-confirm` reads it.
 */
export function optionsReady(
  options: ToolOptions,
  confirmPassword: string,
): boolean {
  if (isMediaToolOptions(options)) return mediaOptionsReady(options);
  switch (options.kind) {
    case "split-csv":
      return Number.isInteger(options.rows) && options.rows >= 1;
    case "merge-csv":
    case "audio-video":
    case "add-audio":
    case "burn-subtitles":
    case "gif-speed":
    case "reverse-gif":
      return true;
    case "rotate-gif":
      return options.degrees !== 0 || options.flip !== "none";
    case "resize-gif":
      return options.percent > 0 || (Number.isInteger(options.width) && options.width >= 1 && options.width <= 4000);
    case "compress-gif":
      return [100, 75, 50].includes(options.scale);
    case "compress":
      return (
        options.targetKb === null ||
        (options.targetKb >= TARGET_KB_MIN &&
          options.targetKb <= PDF_TARGET_KB_MAX)
      );
    case "none":
    case "archive-password":
    case "convert-doc":
    case "crop":
    case "ocr":
    case "compare":
    case "invert":
    case "page-size":
    case "scan":
    case "pdf-image":
    case "pdf-tiff":
    case "pdf-to-word":
    case "pdf-to-excel":
    case "pdf-to-pptx":
    case "pdf-to-html":
    case "pdf-to-markdown":
    case "pdf-to-epub":
    case "pdf-to-pdfa":
    case "photo-metadata":
    case "booklet":
    case "create-zip":
    case "checksum":
    case "palette":
    case "trace":
      return true;
    case "image-redact":
    case "image-watermark":
    case "image-join":
    case "image-split":
    case "image-batch":
    case "image-convert":
    case "svg-png":
    case "image-pdf":
    case "image-cutout":
    case "photo-editor":
    case "screenshot-studio":
    case "image-round":
    case "image-mono":
    case "gif":
    case "social":
      return imageOptionsReady(options);
    case "delete-pages": {
      const drop = parsePageRange(options.range, options.pageCount).length;
      return drop > 0 && drop < options.pageCount;
    }
    case "margins": {
      const sides = [options.top, options.right, options.bottom, options.left];
      return sides.every((mm) => mm >= 0 && mm <= 500) && sides.some((mm) => mm > 0);
    }
    case "change-password":
      return options.password.length > 0 && options.password === confirmPassword;
    case "translate":
    case "summarize":
      return options.mode === "server" || options.key.trim().length > 20;
    case "flatten":
      return (
        options.mode === "form" ||
        (Number.isFinite(options.dpi) && options.dpi >= 96 && options.dpi <= 400)
      );
    case "pdf-to-zip":
      return Number.isInteger(options.split) && options.split >= 0;
    case "alternate-mix":
      return Object.values(options.take).every((n) => Number.isInteger(n) && n >= 1);
    case "nup":
      return (
        options.cols >= 1 &&
        options.rows >= 1 &&
        options.cols * options.rows >= 2
      );
    case "rotate":
      return (
        options.degrees !== 0 ||
        options.flip !== "none" ||
        Object.values(options.perPage ?? {}).some((turn) => turn !== 0)
      );
    case "split":
      return options.mode === "ranges"
        ? options.ranges.trim().length > 0
        : options.mode === "select"
          ? (options.pick ?? "").trim().length > 0
        : options.mode === "fixed"
          ? Number.isInteger(options.everyN ?? 2) && (options.everyN ?? 2) >= 1
        : options.mode === "size"
          ? Number.isFinite(options.maxMb) && options.maxMb > 0
          : options.mode === "text"
            ? options.phrase.trim().length > 0
            : true;
    case "metadata": {
      const keys = options.custom
        .map((entry) => entry.key.trim())
        .filter(Boolean);
      return (
        options.sourceId !== "" &&
        new Set(keys).size === keys.length &&
        keys.every((key) => !RESERVED_INFO_KEYS.has(key))
      );
    }
    case "image-turn":
      return options.degrees !== 0 || options.flipH || options.flipV;
    case "image-crop":
      return options.box.w > 0.04 && options.box.h > 0.04;
    case "target-kb":
      return (
        Number.isFinite(options.maxKb) &&
        options.maxKb >= TARGET_KB_MIN &&
        options.maxKb <= TARGET_KB_MAX
      );
    case "insert-blank":
      return Number.isInteger(options.afterPage) && options.afterPage >= 0;
    case "header-footer":
      return (
        options.left.trim().length > 0 ||
        options.center.trim().length > 0 ||
        options.right.trim().length > 0
      );
    case "password":
      return options.password.trim().length > 0;
    case "unlock":
      return options.lock === "restricted" || options.password.length > 0;
    case "protect":
      return (
        options.password === confirmPassword &&
        (options.password.length > 0 ||
          !(
            options.allowPrint &&
            options.allowCopy &&
            options.allowEdit &&
            options.allowAnnotate
          ))
      );
    case "extract-images":
    case "extract-text":
      return true;
    case "password-confirm":
      return (
        options.password.trim().length > 0 &&
        options.password === confirmPassword
      );
    case "organize":
      return options.entries.some((entry) => entry.src >= 0);
    case "resize":
      return (
        Number.isFinite(options.maxEdge) &&
        options.maxEdge >= RESIZE_MIN &&
        options.maxEdge <= RESIZE_MAX
      );
    case "extract":
      return parsePageRange(options.range, options.pageCount).length >= 1;
    case "sign":
      return options.placements.some(signPlacementReady);
    case "markup":
      return options.marks.some(markupReady);
    case "fill-form":
      return (options.fieldCount ?? 0) > 0 && options.missing.length === 0;
    case "edit":
      return options.marks.some(editMarkReady);
    case "redact":
      return (
        options.boxes.some((box) => box.w > 0.04 && box.h > 0.04) ||
        options.findings.some((f) => f.accepted)
      );
    case "annotate":
      return options.variant === "numbers"
        ? options.bates
          ? batesReady(options)
          : Number.isInteger(options.startAt) && options.startAt >= 0
        : options.text.trim().length > 0;
    case "ask":
      return options.question.trim().length > 0;
  }
}
