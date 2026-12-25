import type { LucideIcon } from "lucide-react";
import {
  Archive, ArrowDownUp, AudioLines, AudioWaveform, Barcode, Binary, Blend, BookOpen, Braces, Captions, CaseSensitive, Circle,
  Clapperboard, Columns2, Contrast, Copy, Crop, Diff, Eraser, EyeOff, FileInput, FileOutput, FilePlus, FileStack, FileX,
  FolderArchive, FolderOpen, Gauge, Grid2x2, Grid3x3, Hash, Highlighter, IdCard, ImageUpscale, Images,
  Info, KeyRound, Languages, Layers2, LayoutDashboard, LayoutGrid, LayoutTemplate, ListOrdered, Lock, LockOpen,
  MapPinOff, MessageCircleQuestionMark, Music, PackageOpen, PanelTop, Paperclip, PenLine, Pipette, QrCode, ReceiptText,
  RectangleEllipsis, RefreshCw, Regex, Repeat, Rewind, RotateCw, Ruler, Scaling, ScanEye, ScanLine, ScanText, Scissors, Share2,
  Shuffle, Signature, SlidersHorizontal, SquareDashed, SquareUser, SquaresUnite, Stamp, SwatchBook, Table, Tags, TextCursorInput,
  TextQuote, TextSearch, Trash2, UserRound, Volume2, VolumeX, WandSparkles, WholeWord, Wrench, AppWindow, Film, Combine, Shrink,
} from "lucide-react";

import type { ToolId } from "@/lib/tools";
import { cn } from "@/lib/utils";

/**
 * An icon shows only what makes its tool different. A tool that does something gets one plain symbol in
 * the colour of its kind of file. A tool that converts gets a page with the format that comes out.
 */
const KIND = {
  pdf: "var(--kind-pdf, #cf2e2a)",
  image: "var(--kind-image, #0b7d73)",
  media: "var(--kind-media, #6d43cc)",
  file: "var(--kind-file, #96600a)",
  text: "var(--kind-text, #3a5a9c)",
};

const FORMAT: Record<string, string> = {
  PDF: "#cf2e2a", W: "#2459c4", P: "#c94f17", X: "#147a4b", CSV: "#147a4b", JPG: "#0b7d73", PNG: "#0b7d73", WEBP: "#0b7d73",
  TIFF: "#0b7d73", SVG: "#0b7d73", GIF: "#a5337a", ICO: "#0b7d73", MP4: "#6d43cc", MP3: "#6d43cc", VTT: "#6d43cc", SRT: "#6d43cc",
};

type Drawing = LucideIcon | string;

const DRAWN: Record<keyof typeof KIND, Partial<Record<ToolId, Drawing>>> = {
  pdf: {
    "compress-pdf": Shrink,
    "merge-pdf": Combine,
    "split-pdf": Scissors,
    "extract-pages": FileOutput,
    "delete-pages": Trash2,
    "pdf-studio": SlidersHorizontal,
    "organize-pdf": LayoutGrid,
    "rotate-pdf": RotateCw,
    "reverse-pages": ArrowDownUp,
    "alternate-mix": Shuffle,
    "delete-blank": FileX,
    "insert-blank": FilePlus,
    "n-up": Grid2x2,
    "pdf-booklet": BookOpen,
    "edit-pdf": PenLine,
    "sign-pdf": Signature,
    "annotate-pdf": Highlighter,
    "fill-pdf-form": TextCursorInput,
    "watermark-pdf": Stamp,
    "page-numbers": ListOrdered,
    "header-footer": PanelTop,
    "bates-numbering": Hash,
    "crop-pdf": Crop,
    "page-size": Ruler,
    "pdf-margins": SquareDashed,
    "pdf-to-jpg": "JPG",
    "pdf-to-png": "PNG",
    "pdf-to-webp": "WEBP",
    "pdf-to-tiff": "TIFF",
    "pdf-to-word": "W",
    "pdf-to-pptx": "P",
    "pdf-to-excel": "X",
    "pdf-to-html": "</>",
    "pdf-to-markdown": "MD",
    "pdf-to-epub": "EPUB",
    "pdf-to-zip": "ZIP",
    "pdf-to-pdfa": Archive,
    "extract-images": Images,
    "extract-attachments": Paperclip,
    "image-to-pdf": "PDF",
    "png-to-pdf": "PDF",
    "heic-to-pdf": "PDF",
    "tiff-to-pdf": "PDF",
    "svg-to-pdf": "PDF",
    "gif-to-pdf": "PDF",
    "bmp-to-pdf": "PDF",
    "scan-to-pdf": ScanLine,
    "word-to-pdf": "PDF",
    "excel-to-pdf": "PDF",
    "pptx-to-pdf": "PDF",
    "markdown-to-pdf": "PDF",
    "csv-to-pdf": "PDF",
    "html-to-pdf": "PDF",
    "epub-to-pdf": "PDF",
    "text-to-pdf": "PDF",
    "create-pdf": FileInput,
    "protect-pdf": Lock,
    "unlock-pdf": LockOpen,
    "change-pdf-password": KeyRound,
    "redact-pdf": EyeOff,
    "pdf-privacy-check": ScanEye,
    "strip-metadata": Eraser,
    "edit-metadata": Tags,
    "flatten-pdf": Layers2,
    "ocr-pdf": ScanText,
    "extract-text": TextSearch,
    "compare-pdfs": Diff,
    "ask-pdf": MessageCircleQuestionMark,
    "translate-pdf": Languages,
    "summarize-pdf": TextQuote,
    "pdf-info": Info,
    "repair-pdf": Wrench,
    "invert-pdf": Contrast,
  },
  image: {
    "compress-image": Shrink,
    "compress-gif": Shrink,
    "compress-to-size": Gauge,
    "exam-photo": IdCard,
    "batch-image-studio": Images,
    "image-to-text": ScanText,
    "image-to-excel": "X",
    "passport-photo": SquareUser,
    "photo-editor": SlidersHorizontal,
    "screenshot-studio": AppWindow,
    "crop-image": Crop,
    "image-upscaler": ImageUpscale,
    "resize-image": Scaling,
    "rotate-image": RotateCw,
    "resize-gif": Scaling,
    "gif-speed": Gauge,
    "reverse-gif": Rewind,
    "crop-gif": Crop,
    "rotate-gif": RotateCw,
    "split-gif": Scissors,
    "social-image-maker": LayoutTemplate,
    "social-image": Share2,
    "redact-image": EyeOff,
    "remove-photo-metadata": MapPinOff,
    "background-remover": UserRound,
    "remove-white-background": WandSparkles,
    "watermark-image": Stamp,
    "collage-maker": LayoutDashboard,
    "join-images": Columns2,
    "split-image": Grid3x3,
    "round-image": Circle,
    "black-white-image": Contrast,
    "read-qr-code": QrCode,
    "read-barcode": Barcode,
    "image-palette": SwatchBook,
    "base64-to-image": Binary,
    "image-to-base64": Binary,
    "convert-image": RefreshCw,
    "heic-to-jpg": "JPG",
    "webp-to-jpg": "JPG",
    "webp-to-png": "PNG",
    "png-to-jpg": "JPG",
    "jpg-to-png": "PNG",
    "jpg-to-webp": "WEBP",
    "png-to-webp": "WEBP",
    "avif-to-jpg": "JPG",
    "svg-to-png": "PNG",
    "image-to-svg": "SVG",
    "make-gif": "GIF",
    "favicon-generator": "ICO",
  },
  media: {
    "trim-video": Scissors,
    "compress-video": Shrink,
    "convert-video": RefreshCw,
    "mute-video": VolumeX,
    "add-audio-to-video": Music,
    "add-subtitles-to-video": Captions,
    "watermark-video": Stamp,
    "merge-video": Combine,
    "crop-video": Crop,
    "resize-video": Scaling,
    "rotate-video": RotateCw,
    "change-video-speed": Gauge,
    "video-to-gif": "GIF",
    "gif-to-mp4": "MP4",
    "audio-to-video": Clapperboard,
    "video-to-images": Film,
    "srt-to-vtt": "VTT",
    "vtt-to-srt": "SRT",
    "video-to-mp3": "MP3",
    "convert-audio": Repeat,
    "trim-audio": Scissors,
    "join-audio": Combine,
    "change-audio-volume": Volume2,
    "change-audio-speed": Gauge,
    "remove-silence": AudioLines,
    "reverse-audio": AudioWaveform,
  },
  file: {
    "create-zip": FolderArchive,
    "extract-zip": PackageOpen,
    "extract-rar": FolderOpen,
    "encrypt-file": Lock,
    "decrypt-file": LockOpen,
    "file-inspector": ScanEye,
    "file-checksum": Hash,
    "file-compare": Diff,
    "duplicate-files": Copy,
    "csv-to-excel": "X",
    "json-to-excel": "X",
    "csv-to-json": "{ }",
    "json-to-csv": "CSV",
    "yaml-to-json": "{ }",
    "json-to-yaml": "YML",
    "xml-to-json": "{ }",
    "json-to-xml": "XML",
    "merge-excel": SquaresUnite,
    "merge-csv": FileStack,
    "split-csv": Scissors,
    "excel-to-csv": "CSV",
    "excel-to-json": "{ }",
  },
  text: {
    "password-generator": RectangleEllipsis,
    "signature-generator": Signature,
    "resume-builder": SquareUser,
    "invoice-generator": ReceiptText,
    "receipt-generator": ReceiptText,
    "csv-studio": Table,
    "color-picker": Pipette,
    "gradient-generator": Blend,
    "barcode-generator": Barcode,
    "qr-generator": QrCode,
    "markdown-editor": PenLine,
    "word-counter": WholeWord,
    "text-case-converter": CaseSensitive,
    "json-formatter": Braces,
    "base64-converter": Binary,
    "diff-checker": Diff,
    "jwt-decoder": KeyRound,
    "regex-tester": Regex,
  },
};

const LOOKUP = new Map<string, { what: Drawing; color: string }>(
  Object.entries(DRAWN).flatMap(([kind, tools]) =>
    Object.entries(tools).map(([id, what]) => {
      const color = KIND[kind as keyof typeof KIND];
      return [id, { what, color: typeof what === "string" ? (FORMAT[what] ?? color) : color }] as const;
    }),
  ),
);

/** Every tool needs a drawing; tool-icon.test.ts asks this of each one. */
export const hasIcon = (id: ToolId) => LOOKUP.has(id);

/** Width of the label and size of its letters, by how many letters it holds. */
const LABEL: Record<number, [number, number]> = { 1: [10.5, 8.4], 2: [12.5, 6.8], 3: [15.5, 6.4], 4: [18, 5.6] };

/** A sheet with its format on a label, the way file managers draw one. */
function FormatPage({ label, color }: { label: string; color: string }) {
  const [width, size] = LABEL[label.length] ?? LABEL[4];
  return (
    <>
      <path d="M7 1.8H15.2L20.6 7.2V20.2A2 2 0 0 1 18.6 22.2H7A2 2 0 0 1 5 20.2V3.8A2 2 0 0 1 7 1.8Z" fill="#fff" stroke="#8a94a3" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
      <path d="M15.2 1.8V5.7A1.5 1.5 0 0 0 16.7 7.2H20.6" fill="none" stroke="#8a94a3" strokeWidth="1.4" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <rect x="1.4" y="10.3" width={width} height="8.8" rx="2" fill={color} />
      <text x={1.4 + width / 2} y="14.9" fontSize={size} fill="#fff" textAnchor="middle" dominantBaseline="central" style={{ fontFamily: "var(--font-display)", fontWeight: 800 }}>
        {label}
      </text>
    </>
  );
}

/** Size comes from className. */
export function ToolIcon({ id, className }: { id: ToolId; className?: string }) {
  const found = LOOKUP.get(id);
  if (!found) return null;
  const { what: Symbol, color } = found;
  return (
    <svg viewBox="0 0 24 24" className={cn("size-7 shrink-0", className)} aria-hidden>
      {typeof Symbol === "string" ? <FormatPage label={Symbol} color={color} /> : <Symbol x="1.5" y="1.5" width="21" height="21" color={color} strokeWidth={2} />}
    </svg>
  );
}
