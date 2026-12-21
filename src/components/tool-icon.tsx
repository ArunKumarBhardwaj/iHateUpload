import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Archive,
  Contrast,
  ArrowDownUp,
  ArrowUpRight,
  Barcode,
  AudioLines,
  BookOpen,
  Check,
  Code,
  Eraser,
  EyeOff,
  Gauge,
  Hash,
  FileDiff,
  Info,
  KeyRound,
  Languages,
  Layers,
  ListChecks,
  MapPinOff,
  Minus,
  Music,
  Captions,
  Palette,
  Paperclip,
  Plus,
  Proportions,
  QrCode,
  ReceiptText,
  Regex,
  Blend,
  RefreshCw,
  Rewind,
  RotateCw,
  Scaling,
  ScanEye,
  ScanLine,
  ScanText,
  Scissors,
  Share2,
  Shuffle,
  Stamp,
  Table,
  Tags,
  TextCursorInput,
  Volume2,
  VolumeX,
  WandSparkles,
  Wrench,
  X,
} from "lucide-react";

import type { ToolId } from "@/lib/tools";
import { cn } from "@/lib/utils";

/**
 * Every tool is a small drawn object on a 96 by 96 board: a page being squeezed, a film strip with
 * scissors, a folder with a padlock. They share a handful of parts, so a new tool is usually one line
 * in ART: an object plus a badge saying what happens to it.
 */

/** Each job group owns one colour; dots in the footer wear it. */
export const GROUP_COLOR: Record<string, string> = {
  compress: "#18975a",
  "to-pdf": "#e5322d",
  "from-pdf": "#f2a516",
  image: "#d9488f",
  organize: "#ee6b2f",
  edit: "#7c4ddb",
  security: "#2563eb",
  read: "#0e9384",
  "convert-image": "#5b5bd6",
  files: "#7a5c3e",
  video: "#c2410c",
  audio: "#a21caf",
};

const TONES = {
  red: ["#ff6f61", "#df2f2c"],
  blue: ["#5aa2ff", "#1f5fe0"],
  green: ["#3fc98c", "#0f8a5b"],
  yellow: ["#ffd866", "#f5ab17"],
  violet: ["#a98bff", "#6a45e0"],
  dark: ["#59616e", "#272c35"],
  orange: ["#ff9d4a", "#e8650c"],
  pink: ["#ff8abb", "#d93f86"],
  teal: ["#3fc4c4", "#0c8389"],
  paper: ["#ffffff", "#e9edf3"],
} as const;
type Tone = keyof typeof TONES;
const paint = (tone: Tone) => `url(#tone-${tone})`;

/** The colours every icon paints with. Rendered once, in the layout. */
export function IconDefs() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden>
      <defs>
        {Object.entries(TONES).map(([tone, [from, to]]) => (
          <linearGradient key={tone} id={`tone-${tone}`} x2="0" y2="1">
            <stop stopColor={from} />
            <stop offset="1" stopColor={to} />
          </linearGradient>
        ))}
      </defs>
    </svg>
  );
}

/** A soft shadow from two offset copies. A blur filter on 120 icons would make scrolling heavy. */
function Solid({ d, fill, edge = false }: { d: string; fill: string; edge?: boolean }) {
  return (
    <>
      <path d={d} transform="translate(0 3.2)" fill="#1b2a44" stroke="#1b2a44" strokeWidth="3" opacity=".06" />
      <path d={d} transform="translate(0 1.6)" fill="#1b2a44" stroke="#1b2a44" strokeWidth=".8" opacity=".14" />
      <path d={d} fill={fill} stroke={edge ? "#1b2a44" : undefined} strokeOpacity=".1" strokeWidth=".8" />
    </>
  );
}

const box = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y}H${x + w - r}a${r} ${r} 0 0 1 ${r} ${r}V${y + h - r}a${r} ${r} 0 0 1 ${-r} ${r}H${x + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${y + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

type Place = { x: number; y: number; w: number; h: number; turn?: number };
const turned = ({ x, y, w, h, turn }: Place) => (turn ? `rotate(${turn} ${x + w / 2} ${y + h / 2})` : undefined);

function Text({ x, y, size, children, fill = "#fff" }: { x: number; y: number; size: number; children: string; fill?: string }) {
  return (
    <text x={x} y={y} fontSize={size} fill={fill} textAnchor="middle" dominantBaseline="central" style={{ fontFamily: "var(--font-display)", fontWeight: 700 }}>
      {children}
    </text>
  );
}

/** A sheet of paper with a folded corner. */
function Page({ x = 17, y = 12, w = 50, h = 66, turn, tone = "paper", lines = 4, children }: Partial<Place> & { tone?: Tone; lines?: number; children?: ReactNode }) {
  const white = tone === "paper";
  const fold = Math.min(13, w * 0.28);
  return (
    <g transform={turned({ x, y, w, h, turn })}>
      <Solid edge={white} fill={paint(tone)} d={`M${x + 5} ${y}H${x + w - fold}L${x + w} ${y + fold}V${y + h - 5}a5 5 0 0 1-5 5H${x + 5}a5 5 0 0 1-5-5V${y + 5}a5 5 0 0 1 5-5Z`} />
      <path d={`M${x + w - fold} ${y}V${y + fold - 4}a4 4 0 0 0 4 4H${x + w}Z`} fill={white ? "#c5d0de" : "#fff"} opacity={white ? 1 : 0.45} />
      {[1, 0.82, 1, 0.55].slice(0, lines).map((part, i) => (
        <rect key={i} x={x + 8} y={y + 21 + i * 8} width={(w - 16) * part} height="3.4" rx="1.7" fill={white ? "#b6c1d0" : "#fff"} opacity={white ? 1 : 0.7} />
      ))}
      {children}
    </g>
  );
}

/** A printed photo; `label` names its format along the top, clear of the badge. */
function Picture({ x = 15, y = 22, w = 62, h = 48, turn, label, tone = "blue" }: Partial<Place> & { label?: string; tone?: Tone }) {
  const [l, t, r] = [x + 4, y + (label ? 17 : 4), x + w - 4];
  const b = y + h - 4;
  const at = (px: number, py: number) => `${l + (r - l) * px} ${t + (b - t) * py}`;
  return (
    <g transform={turned({ x, y, w, h, turn })}>
      <Solid edge fill="#fff" d={box(x, y, w, h, 7)} />
      <path d={box(l, t, r - l, b - t, 4)} fill="#9fd0f5" />
      <circle cx={l + (r - l) * 0.74} cy={t + (b - t) * 0.28} r={w * 0.08} fill="#fff1bd" />
      <path d={`M${at(0, 0.78)}L${at(0.34, 0.36)}L${at(0.6, 0.72)}L${at(0.75, 0.54)}L${at(1, 0.84)}V${b - 4}a4 4 0 0 1-4 4H${l + 4}a4 4 0 0 1-4-4Z`} fill="#2f9e78" />
      {label ? <Text x={x + w / 2} y={y + 10} size={13} fill={TONES[tone][1]}>{label}</Text> : null}
    </g>
  );
}

/** The rounded square on the corner: what the tool does, or what comes out. */
function Badge({ tone, Icon, label, x = 43, y = 43, s = 41 }: { tone: Tone; Icon?: LucideIcon; label?: string; x?: number; y?: number; s?: number }) {
  const ink = tone === "yellow" ? "#5c3b00" : "#fff";
  return (
    <>
      <path d={box(x - 2.5, y - 2.5, s + 5, s + 5, 11.5)} fill="#fff" opacity=".9" />
      <Solid fill={paint(tone)} d={box(x, y, s, s, 9.5)} />
      {Icon ? <Icon x={x + s * 0.2} y={y + s * 0.2} width={s * 0.6} height={s * 0.6} color={ink} strokeWidth={2.5} /> : null}
      {label ? <Text x={x + s / 2} y={y + s / 2 + 0.5} size={s * ({ 1: 0.64, 2: 0.5, 3: 0.4 }[label.length] ?? 0.31)} fill={ink}>{label}</Text> : null}
    </>
  );
}

/** Two green bars pressing together around whatever is between them. */
function Press({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <Solid fill={paint("green")} d={box(13, 9, 70, 13, 6.5)} />
      <Solid fill={paint("green")} d={box(13, 73, 70, 13, 6.5)} />
    </>
  );
}

function Corners() {
  return <path d="M12 33V15H30M66 81H84V63" fill="none" stroke={TONES.dark[1]} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />;
}

/** `play` is how far along the button sits; a badge needs it out of the way. */
function FilmStrip({ x = 11, y = 22, w = 72, h = 52, play = 0.5 }: Partial<Place> & { play?: number }) {
  const step = (w - 12) / 5;
  const [cx, cy] = [x + w * play, y + h / 2];
  return (
    <>
      <Solid fill={paint("dark")} d={box(x, y, w, h, 10)} />
      {[0, 1, 2, 3, 4].map((i) =>
        [y + 5, y + h - 10].map((top) => <rect key={`${i}${top}`} x={x + 8.5 + i * step} y={top} width={step * 0.55} height="5" rx="1.5" fill="#fff" opacity=".55" />),
      )}
      <circle cx={cx} cy={cy} r={h * 0.25} fill={paint("orange")} />
      <path d={`M${cx - 3.5} ${cy - 6}l9.5 6l-9.5 6Z`} fill="#fff" />
    </>
  );
}

function Disc({ x = 43, y = 45, r = 33 }: { x?: number; y?: number; r?: number }) {
  return (
    <>
      <Solid fill={paint("dark")} d={disc(x, y, r)} />
      {[0.78, 0.6].map((part) => <circle key={part} cx={x} cy={y} r={r * part} fill="none" stroke="#fff" strokeOpacity=".16" />)}
      <circle cx={x} cy={y} r={r * 0.37} fill={paint("violet")} />
      <circle cx={x} cy={y} r={r * 0.09} fill="#fff" />
    </>
  );
}

function Folder({ zip = false, children }: { zip?: boolean; children?: ReactNode }) {
  return (
    <>
      <Solid fill={paint("blue")} d="M11 27a6 6 0 0 1 6-6H37l7 8H79a6 6 0 0 1 6 6V74a6 6 0 0 1-6 6H17a6 6 0 0 1-6-6Z" />
      {children}
      <path d="M11 42a3 3 0 0 1 3-3H82a3 3 0 0 1 3 3V74a6 6 0 0 1-6 6H17a6 6 0 0 1-6-6Z" fill="#7db6ff" />
      {zip ? (
        <>
          {[0, 1, 2, 3].map((i) => <rect key={i} x={i % 2 ? 48 : 42} y={40 + i * 5.5} width="6" height="3.6" fill="#1b4fb8" />)}
          <rect x="43" y="62" width="10" height="11" rx="3" fill="#fff" />
        </>
      ) : null}
    </>
  );
}

function Padlock({ open = false }: { open?: boolean }) {
  return (
    <>
      <path d={open ? "M53 59V46a11 11 0 0 1 21-4" : "M53 59V51a11 11 0 0 1 22 0V59"} fill="none" stroke="#8792a3" strokeWidth="5.5" strokeLinecap="round" />
      <Solid fill={paint(open ? "green" : "yellow")} d={box(45, 57, 38, 28, 7)} />
      <circle cx="64" cy="69" r="3.6" fill={open ? "#fff" : "#7a4d00"} />
      <rect x="62.5" y="70" width="3" height="7" rx="1.5" fill={open ? "#fff" : "#7a4d00"} />
    </>
  );
}

function Pencil() {
  return (
    <g transform="rotate(38 66 56)">
      <Solid fill={paint("yellow")} d="M60 28H73V69L66.5 82L60 69Z" />
      <path d="M60 23a3 3 0 0 1 3-3H70a3 3 0 0 1 3 3V29H60Z" fill="#ef7d7d" />
      <path d="M60 69H73L66.5 82Z" fill="#f6dcb6" />
      <path d="M64 77H69L66.5 82Z" fill="#272c35" />
    </g>
  );
}

function Marker() {
  return (
    <g transform="rotate(35 70 58)">
      <Solid fill={paint("dark")} d={box(62, 28, 17, 38, 4)} />
      <path d="M64 66H77L74 75H67Z" fill="#dfe4ea" />
      <path d="M67 75H74V81L67 84Z" fill="#ffcf2e" />
    </g>
  );
}

function Phone() {
  return (
    <>
      <Solid fill={paint("dark")} d={box(15, 10, 40, 74, 9)} />
      <path d={box(19, 17, 32, 60, 4)} fill="#9fd0f5" />
      <path d="M19 62L31 46L40 58L45 52L51 60V73a4 4 0 0 1-4 4H23a4 4 0 0 1-4-4Z" fill="#2f9e78" />
    </>
  );
}

/** A file known by its format: the format's colour with its letters on it. */
const formatPage = (label: string, tone: Tone) => (
  <Page x={14} y={11} w={52} h={66} tone={tone} lines={0}>
    <Text x={label.length === 1 ? 33 : 36} y={label.length === 1 ? 36 : 32} size={label.length === 1 ? 30 : label.length > 3 ? 13.5 : 16}>{label}</Text>
  </Page>
);

const sheet = <Page x={14} y={11} turn={-4} />;
const photo = <Picture x={11} y={16} w={62} h={50} turn={-4} />;
const pdf = <Badge tone="red" label="PDF" />;
const on = (object: ReactNode, tone: Tone, what: LucideIcon | string) => (
  <>
    {object}
    {typeof what === "string" ? <Badge tone={tone} label={what} /> : <Badge tone={tone} Icon={what} />}
  </>
);
const toPdf = (source: ReactNode) => <>{source}{pdf}</>;
const imageTo = (from: string, fromTone: Tone, to: string, toTone: Tone) => on(<Picture x={10} y={9} w={62} h={62} label={from} tone={fromTone} />, toTone, to);
const bars = (rows: [number, number, number][], fill = "#272c35") => rows.map(([x, y, w]) => <rect key={`${x}${y}`} x={x} y={y} width={w} height="7.5" rx="1.5" fill={fill} />);

const ART: Record<ToolId, ReactNode> = {
  // Smaller
  "compress-pdf": <Press><Page x={26} y={21} w={44} h={54} /></Press>,
  "compress-image": <Press><Picture x={18} y={25} w={60} h={46} /></Press>,
  "resize-gif": on(<Picture x={10} y={9} w={62} h={62} label="GIF" tone="pink" />, "blue", Scaling),
  "gif-speed": on(<Picture x={10} y={9} w={62} h={62} label="GIF" tone="pink" />, "green", Gauge),
  "reverse-gif": on(<Picture x={10} y={9} w={62} h={62} label="GIF" tone="pink" />, "violet", Rewind),
  "split-gif": on(<Picture x={10} y={9} w={62} h={62} label="GIF" tone="pink" />, "teal", Scissors),
  "compress-gif": <Press><Picture x={18} y={25} w={60} h={46} label="GIF" tone="pink" /></Press>,
  "compress-to-size": on(photo, "green", "KB"),
  "batch-image-studio": on(photo, "teal", "ZIP"),
  "resume-builder": on(<Page lines={5} />, "blue", "CV"),
  "image-to-text": on(photo, "violet", "OCR"),
  "image-to-excel": on(photo, "green", "XLS"),
  "signature-generator": on(photo, "violet", "Ink"),
  "passport-photo": on(photo, "blue", "ID"),
  "exam-photo": (
    <>
      <Solid edge fill="#fff" d={box(20, 10, 50, 64, 7)} />
      <path d={box(24, 14, 42, 56, 4)} fill="#bcdcf8" />
      <circle cx="45" cy="35" r="10" fill="#f3c19b" />
      <path d="M35 34a10 10 0 0 1 20 0c-4-4-14-5-20 0Z" fill="#3b2c26" />
      <path d="M26 70V64c0-9 9-14 19-14s19 5 19 14V70Z" fill="#274b8f" />
      <Badge tone="green" Icon={Check} x={52} y={52} s={32} />
    </>
  ),

  // To PDF
  "image-to-pdf": toPdf(photo),
  "png-to-pdf": toPdf(formatPage("PNG", "teal")),
  "heic-to-pdf": toPdf(<Phone />),
  "tiff-to-pdf": toPdf(formatPage("TIFF", "violet")),
  "svg-to-pdf": toPdf(formatPage("SVG", "orange")),
  "gif-to-pdf": toPdf(formatPage("GIF", "pink")),
  "bmp-to-pdf": toPdf(formatPage("BMP", "green")),
  "scan-to-pdf": on(<Page x={16} y={11} />, "red", ScanLine),
  "word-to-pdf": toPdf(formatPage("W", "blue")),
  "excel-to-pdf": toPdf(formatPage("X", "green")),
  "pptx-to-pdf": toPdf(formatPage("P", "orange")),
  "markdown-to-pdf": toPdf(formatPage("MD", "dark")),
  "csv-to-pdf": toPdf(formatPage("CSV", "green")),
  "html-to-pdf": toPdf(formatPage("</>", "orange")),
  "epub-to-pdf": toPdf(formatPage("EPUB", "teal")),
  "text-to-pdf": toPdf(formatPage("TXT", "dark")),
  "password-generator": on(<Page x={16} y={11} lines={2} />, "violet", KeyRound),
  "invoice-generator": on(<Page x={16} y={11} lines={3} />, "blue", ReceiptText),
  "csv-studio": on(<Page x={16} y={11} lines={3} />, "green", Table),
  "color-picker": on(photo, "pink", Palette),
  "qr-generator": on(<Page x={16} y={11} lines={0} />, "dark", QrCode),
  "receipt-generator": on(<Page x={16} y={11} lines={3} />, "green", ReceiptText),
  "file-inspector": on(<Page x={16} y={11} lines={3} />, "blue", ScanEye),
  "markdown-editor": on(<Page x={16} y={11} lines={2} />, "violet", TextCursorInput),
  "gradient-generator": on(photo, "pink", Blend),
  "json-formatter": on(<Page x={16} y={11} lines={3} />, "blue", Code),
  "base64-converter": on(<Page x={16} y={11} lines={3} />, "green", ArrowDownUp),
  "diff-checker": on(<Page x={16} y={11} lines={3} />, "violet", FileDiff),
  "jwt-decoder": on(<Page x={16} y={11} lines={3} />, "orange", KeyRound),
  "text-case-converter": on(<Page x={16} y={11} lines={3} />, "pink", TextCursorInput),
  "background-remover": on(photo, "pink", Scissors),
  "image-upscaler": on(photo, "blue", Scaling),
  "barcode-generator": on(<Page lines={0} />, "dark", Barcode),
  "base64-to-image": on(photo, "green", "64"),
  "merge-excel": on(formatPage("XLS", "green"), "blue", Layers),
  "pdf-studio": on(<Page />, "red", Layers),
  "social-image-maker": on(photo, "blue", TextCursorInput),
  "collage-maker": on(photo, "violet", Layers),
  "word-counter": on(<Page x={16} y={11} lines={4} />, "blue", TextCursorInput),
  "regex-tester": on(<Page x={16} y={11} lines={2} />, "dark", Regex),
  "create-pdf": on(<Page x={16} y={11} lines={2} />, "red", Plus),

  // From PDF
  "pdf-to-jpg": <>{sheet}<Picture x={35} y={40} w={50} h={42} turn={5} /></>,
  "pdf-to-png": on(sheet, "teal", "PNG"),
  "pdf-to-webp": on(sheet, "violet", "WEBP"),
  "pdf-to-tiff": on(sheet, "violet", "TIFF"),
  "pdf-to-word": on(sheet, "blue", "W"),
  "pdf-to-pptx": on(sheet, "orange", "P"),
  "pdf-to-excel": on(sheet, "green", Table),
  "pdf-to-html": on(sheet, "orange", Code),
  "pdf-to-markdown": on(sheet, "dark", "MD"),
  "pdf-to-epub": on(sheet, "teal", BookOpen),
  "pdf-to-zip": on(sheet, "blue", "ZIP"),
  "pdf-to-pdfa": on(sheet, "dark", Archive),
  "extract-images": <>{sheet}<Picture x={33} y={34} w={44} h={35} turn={-7} /><Picture x={42} y={50} w={44} h={35} turn={6} /></>,
  "extract-attachments": on(sheet, "dark", Paperclip),

  // Pictures
  "photo-editor": on(photo, "orange", WandSparkles),
  "screenshot-studio": on(photo, "violet", Proportions),
  "crop-image": <><Picture x={22} y={26} w={52} h={44} /><Corners /></>,
  "resize-image": on(photo, "blue", Scaling),
  "rotate-image": on(<Picture x={12} y={17} w={58} h={46} turn={-13} />, "orange", RotateCw),
  "social-image": on(photo, "pink", Share2),
  "redact-image": on(<>{photo}{bars([[20, 38, 34]])}</>, "dark", EyeOff),
  "remove-photo-metadata": on(photo, "red", MapPinOff),
  "remove-white-background": on(photo, "violet", WandSparkles),
  "watermark-image": on(photo, "orange", Stamp),
  "join-images": <><Picture x={9} y={17} w={50} h={42} turn={-7} /><Picture x={37} y={37} w={50} h={42} turn={4} /></>,
  "split-image": (
    <>
      {[[12, 16, "#9fd0f5"], [50, 16, "#ffe9a8"], [12, 50, "#2f9e78"], [50, 50, "#58b594"]].map(([x, y, fill]) => (
        <g key={`${x}${y}`}>
          <Solid edge fill="#fff" d={box(Number(x), Number(y), 34, 30, 6)} />
          <path d={box(Number(x) + 3.5, Number(y) + 3.5, 27, 23, 3)} fill={String(fill)} />
        </g>
      ))}
    </>
  ),
  "round-image": (
    <>
      <Solid edge fill="#fff" d={disc(48, 46, 35)} />
      <circle cx="48" cy="46" r="31" fill="#9fd0f5" />
      <circle cx="60" cy="33" r="5.5" fill="#fff1bd" />
      <path d="M18 54L38 34L54 52L62 44L78.5 55a31 31 0 0 1-60.5-1Z" fill="#2f9e78" />
    </>
  ),

  // Picture formats
  "convert-image": on(<><Picture x={24} y={11} w={52} h={42} turn={8} /><Picture x={10} y={20} w={54} h={44} turn={-5} /></>, "violet", RefreshCw),
  "heic-to-jpg": <><Phone /><Picture x={37} y={38} w={48} h={42} turn={6} /></>,
  "webp-to-jpg": imageTo("WEBP", "violet", "JPG", "yellow"),
  "webp-to-png": imageTo("WEBP", "violet", "PNG", "teal"),
  "png-to-jpg": imageTo("PNG", "teal", "JPG", "yellow"),
  "jpg-to-png": imageTo("JPG", "orange", "PNG", "teal"),
  "jpg-to-webp": imageTo("JPG", "orange", "WEBP", "violet"),
  "png-to-webp": imageTo("PNG", "teal", "WEBP", "violet"),
  "avif-to-jpg": imageTo("AVIF", "pink", "JPG", "yellow"),
  "svg-to-png": imageTo("SVG", "orange", "PNG", "teal"),
  "black-white-image": on(
    <g style={{ filter: "grayscale(1)" }}>
      <Picture x={11} y={16} w={62} h={50} turn={-4} />
    </g>,
    "dark",
    Contrast,
  ),
  "image-to-svg": imageTo("PNG", "teal", "SVG", "orange"),
  "make-gif": on(<><Picture x={26} y={9} w={50} h={40} /><Picture x={18} y={16} w={50} h={40} /><Picture x={10} y={23} w={50} h={40} /></>, "pink", "GIF"),
  "favicon-generator": (
    <>
      <Solid edge fill={paint("paper")} d={box(10, 18, 76, 58, 8)} />
      <path d="M10 26a8 8 0 0 1 8-8H78a8 8 0 0 1 8 8V35H10Z" fill="#c5d0de" />
      <path d={box(17, 22, 34, 13, 4)} fill="#fff" />
      <path d={box(21, 25, 7, 7, 2)} fill={TONES.red[1]} />
      <rect x="32" y="27" width="14" height="3.4" rx="1.7" fill="#b6c1d0" />
      <Solid fill={paint("red")} d={box(35, 43, 26, 26, 7)} />
      <path d="M48 48.500l2.5 5 5.5.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.5-.8Z" fill="#fff" />
    </>
  ),

  // Pages
  "merge-pdf": <><Page x={12} y={13} w={42} h={56} turn={-9} tone="red" /><Page x={40} y={25} w={43} h={57} turn={5} /></>,
  "split-pdf": (
    <>
      <Solid edge fill={paint("paper")} d="M22 15a5 5 0 0 1 5-5H61L73 22V39L65 44L56 38L47 44L38 38L29 44L22 39Z" />
      <path d="M61 10V18a4 4 0 0 0 4 4H73Z" fill="#c5d0de" />
      {[[30, 24, 24], [30, 31, 34]].map(([x, y, w]) => <rect key={y} x={x} y={y} width={w} height="3.4" rx="1.7" fill="#b6c1d0" />)}
      <Solid fill={paint("red")} d="M22 54L29 59L38 53L47 59L56 53L65 59L73 54V78a5 5 0 0 1-5 5H27a5 5 0 0 1-5-5Z" />
    </>
  ),
  "extract-pages": on(<><Page x={10} y={14} w={42} h={56} tone="red" /><Page x={26} y={9} w={44} h={58} turn={5} /></>, "green", ArrowUpRight),
  "delete-pages": on(sheet, "red", Minus),
  "organize-pdf": (
    <>
      {([[14, 10, "paper"], [52, 10, "red"], [14, 50, "blue"], [52, 50, "paper"]] as const).map(([x, y, tone]) => (
        <Page key={`${x}${y}`} x={x} y={y} w={29} h={35} tone={tone} lines={1} />
      ))}
    </>
  ),
  "rotate-pdf": on(<Page x={16} y={12} w={46} h={60} turn={-14} />, "orange", RotateCw),
  "reverse-pages": on(<><Page x={24} y={9} w={44} h={58} tone="red" /><Page x={12} y={15} w={44} h={58} /></>, "blue", ArrowDownUp),
  "alternate-mix": on(<><Page x={30} y={9} w={40} h={54} tone="blue" /><Page x={20} y={13} w={40} h={54} /><Page x={10} y={17} w={40} h={54} tone="red" /></>, "violet", Shuffle),
  "delete-blank": on(<Page x={15} y={11} lines={0} />, "red", X),
  "insert-blank": on(<><Page x={24} y={9} w={44} h={58} /><Page x={12} y={15} w={44} h={58} lines={0} /></>, "green", Plus),
  "n-up": (
    <Page x={15} y={9} w={62} h={76} lines={0}>
      {([[22, 25, "red"], [47, 25, "blue"], [22, 54, "yellow"], [47, 54, "green"]] as const).map(([x, y, tone]) => (
        <path key={`${x}${y}`} d={box(x, y, 22, 25, 3)} fill={paint(tone)} />
      ))}
    </Page>
  ),
  "pdf-booklet": (
    <>
      <Solid fill={paint("red")} d="M8 24a5 5 0 0 1 5-5H83a5 5 0 0 1 5 5V72a5 5 0 0 1-5 5H13a5 5 0 0 1-5-5Z" />
      <path d="M48 24C40 16 24 15 13 17V69c11-2 27-1 35 6Z" fill="#fff" />
      <path d="M48 24C56 16 72 15 83 17V69c-11-2-27-1-35 6Z" fill="#e9edf3" />
      {[30, 39, 48].map((y) => <path key={y} d={`M20 ${y}c7-1 15 0 21 3M76 ${y}c-7-1-15 0-21 3`} fill="none" stroke="#b6c1d0" strokeWidth="3.2" strokeLinecap="round" />)}
    </>
  ),

  // Edit and sign
  "edit-pdf": <><Page x={15} y={13} w={50} h={66} /><Pencil /></>,
  "sign-pdf": (
    <Page x={19} y={11} w={58} h={73} lines={0}>
      <path d="M28 56c5-18 13-25 14-18 1 8-9 20-5 20 5 0 7-13 11-12 3 1-1 10 3 10 4 0 5-6 8-6 2 0 1 5 8 4" fill="none" stroke={TONES.blue[1]} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="28" y="69" width="40" height="3" rx="1.5" fill="#b6c1d0" />
    </Page>
  ),
  "annotate-pdf": <><Page x={15} y={13} w={52} h={66}><rect x="20" y="39" width="40" height="9" rx="2" fill="#ffd643" opacity=".7" /></Page><Marker /></>,
  "fill-pdf-form": on(
    <Page x={15} y={11} w={52} h={66} lines={0}>
      {[30, 43, 56].map((y) => <g key={y}><rect x="23" y={y} width="8" height="8" rx="2" fill="none" stroke={TONES.blue[1]} strokeWidth="2.4" /><rect x="36" y={y + 2.3} width="22" height="3.4" rx="1.7" fill="#b6c1d0" /></g>)}
    </Page>,
    "blue",
    TextCursorInput,
  ),
  "watermark-pdf": on(sheet, "orange", Stamp),
  "page-numbers": on(sheet, "violet", "1"),
  "header-footer": (
    <Page x={19} y={10} w={58} h={74} lines={0}>
      <rect x="27" y="27" width="42" height="9" rx="2.5" fill={paint("violet")} />
      {[43, 51].map((y) => <rect key={y} x="27" y={y} width={y === 43 ? 42 : 30} height="3.4" rx="1.7" fill="#b6c1d0" />)}
      <rect x="27" y="66" width="42" height="9" rx="2.5" fill={paint("violet")} />
    </Page>
  ),
  "bates-numbering": on(sheet, "violet", "001"),
  "crop-pdf": <><Page x={25} y={17} w={46} h={60} /><Corners /></>,
  "page-size": on(sheet, "blue", Proportions),
  "pdf-margins": (
    <Page x={18} y={9} w={60} h={76} lines={0}>
      <rect x="27" y="25" width="42" height="50" rx="3" fill="none" stroke={TONES.violet[1]} strokeWidth="2.6" strokeDasharray="5 4" />
      {[35, 43, 51, 59].map((y, i) => <rect key={y} x="33" y={y} width={[30, 24, 30, 16][i]} height="3.4" rx="1.7" fill="#b6c1d0" />)}
    </Page>
  ),

  // Locks and privacy
  "protect-pdf": <><Page x={15} y={11} w={50} h={66} /><Padlock /></>,
  "unlock-pdf": <><Page x={15} y={11} w={50} h={66} /><Padlock open /></>,
  "change-pdf-password": on(sheet, "yellow", KeyRound),
  "redact-pdf": <Page x={20} y={9} w={58} h={76} lines={0}>{bars([[28, 28, 30], [28, 54, 42]])}{[42, 68].map((y) => <rect key={y} x="28" y={y} width={y === 42 ? 42 : 26} height="3.4" rx="1.7" fill="#b6c1d0" />)}</Page>,
  "pdf-privacy-check": on(sheet, "blue", ScanEye),
  "strip-metadata": on(sheet, "pink", Eraser),
  "edit-metadata": on(sheet, "orange", Tags),
  "flatten-pdf": on(sheet, "violet", Layers),

  // Read and repair
  "ocr-pdf": on(sheet, "teal", ScanText),
  "extract-text": on(sheet, "dark", "T"),
  "compare-pdfs": <><Page x={8} y={18} w={38} h={54}><rect x="14" y="46" width="22" height="6" rx="2" fill="#ff8d85" opacity=".75" /></Page><Page x={50} y={18} w={38} h={54}><rect x="56" y="46" width="22" height="6" rx="2" fill="#58cf9c" opacity=".8" /></Page></>,
  "ask-pdf": (
    <>
      {sheet}
      <Solid fill={paint("teal")} d="M46 41H78a8 8 0 0 1 8 8V68a8 8 0 0 1-8 8H62L51 85V76H46a8 8 0 0 1-8-8V49a8 8 0 0 1 8-8Z" />
      <Text x={62} y={59} size={27}>?</Text>
    </>
  ),
  "translate-pdf": on(sheet, "teal", Languages),
  "summarize-pdf": on(sheet, "teal", ListChecks),
  "pdf-info": on(sheet, "blue", Info),
  "repair-pdf": on(sheet, "orange", Wrench),
  "invert-pdf": (
    <Page x={20} y={9} w={58} h={76} lines={4}>
      <path d="M49 9H65L78 22V80a5 5 0 0 1-5 5H49Z" fill={paint("dark")} />
      {[1, 0.82, 1, 0.55].map((part, i) => 28 + 42 * part > 49 && <rect key={i} x="49" y={30 + i * 8} width={28 + 42 * part - 49} height="3.4" rx="1.7" fill="#fff" opacity=".75" />)}
    </Page>
  ),

  // Video
  "trim-video": on(<FilmStrip y={13} play={0.28} />, "red", Scissors),
  "compress-video": <Press><FilmStrip x={17} y={25} w={62} h={45} /></Press>,
  "convert-video": on(<FilmStrip y={13} play={0.28} />, "violet", RefreshCw),
  "mute-video": on(<FilmStrip y={13} play={0.28} />, "red", VolumeX),
  "merge-video": on(<><FilmStrip x={6} y={10} w={60} h={44} play={0.4} /><FilmStrip x={22} y={34} w={60} h={44} play={0.6} /></>, "blue", Plus),
  "crop-video": <><FilmStrip x={21} y={26} w={54} h={44} /><Corners /></>,
  "resize-video": on(<FilmStrip y={13} play={0.28} />, "blue", Scaling),
  "rotate-video": on(<g transform="rotate(-11 47 41)"><FilmStrip y={13} play={0.28} /></g>, "orange", RotateCw),
  "change-video-speed": on(<FilmStrip y={13} play={0.28} />, "green", Gauge),
  "video-to-gif": on(<FilmStrip y={13} play={0.28} />, "pink", "GIF"),
  "audio-to-video": <><Disc x={36} y={40} r={27} /><FilmStrip x={36} y={40} w={52} h={40} play={0.4} /></>,
  "gif-to-mp4": imageTo("GIF", "pink", "MP4", "violet"),
  "video-to-images": <><FilmStrip y={13} play={0.28} /><Picture x={38} y={42} w={48} h={40} turn={5} /></>,

  // Sound
  "video-to-mp3": on(<FilmStrip y={13} play={0.28} />, "violet", Music),
  "add-audio-to-video": on(<FilmStrip y={13} play={0.28} />, "green", Music),
  "add-subtitles-to-video": on(<FilmStrip y={13} play={0.28} />, "violet", Captions),
  "convert-audio": on(<Disc />, "blue", RefreshCw),
  "trim-audio": on(<Disc />, "red", Scissors),
  "join-audio": <><Disc x={35} y={38} r={26} /><Disc x={59} y={57} r={26} /></>,
  "change-audio-volume": on(<Disc />, "green", Volume2),
  "change-audio-speed": on(<Disc />, "orange", Gauge),
  "remove-silence": on(<Disc />, "teal", AudioLines),
  "reverse-audio": on(<Disc />, "pink", Rewind),

  // Files
  "file-compare": on(<Folder />, "orange", FileDiff),
  "duplicate-files": on(<Folder />, "pink", Layers),
  "create-zip": on(<Folder zip />, "green", Plus),
  "extract-zip": <Folder zip><Page x={28} y={9} w={40} h={50} lines={2} /></Folder>,
  "extract-rar": on(<Folder zip />, "violet", "RAR"),
  "encrypt-file": <><Folder /><Padlock /></>,
  "decrypt-file": <><Folder /><Padlock open /></>,
  "file-checksum": on(<Folder />, "teal", Hash),
  "image-palette": on(<Picture x={11} y={16} w={62} h={50} turn={-4} tone="orange" />, "pink", Palette),
  "read-barcode": on(<Picture x={11} y={16} w={62} h={50} turn={-4} tone="green" />, "dark", Barcode),
  "read-qr-code": on(<Picture x={11} y={16} w={62} h={50} turn={-4} />, "violet", QrCode),
  "excel-to-csv": on(formatPage("XLS", "green"), "teal", "CSV"),
  "excel-to-json": on(formatPage("XLS", "green"), "orange", "{ }"),
  "image-to-base64": on(<Picture x={11} y={16} w={62} h={50} turn={-4} />, "dark", "64"),
  "csv-to-excel": on(formatPage("CSV", "orange"), "green", "XLS"),
  "json-to-excel": on(formatPage("JSON", "orange"), "green", "XLS"),
  "csv-to-json": on(formatPage("CSV", "green"), "orange", "{ }"),
  "split-csv": on(formatPage("CSV", "green"), "dark", Scissors),
  "merge-csv": on(formatPage("CSV", "green"), "blue", Layers),
  "yaml-to-json": on(formatPage("YAML", "violet"), "orange", "{ }"),
  "json-to-yaml": on(formatPage("{ }", "orange"), "violet", "YML"),
  "srt-to-vtt": on(formatPage("SRT", "dark"), "blue", "VTT"),
  "vtt-to-srt": on(formatPage("VTT", "blue"), "dark", "SRT"),
  "json-to-csv": on(formatPage("{ }", "orange"), "green", "CSV"),
};

/** Size comes from className. Leave room around small ones: the drawing fills its box. */
export function ToolIcon({ id, className }: { id: ToolId; className?: string }) {
  return (
    <svg viewBox="4 4 88 88" className={cn("size-10 shrink-0", className)} aria-hidden>
      {ART[id]}
    </svg>
  );
}
