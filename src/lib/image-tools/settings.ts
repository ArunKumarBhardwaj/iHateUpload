import type { Layer } from "./layers";
import type { JoinSettings, SocialSizeId } from "./layout";
import type { PageSetup } from "@/lib/image-pdf/layout";
import type { RatioBox } from "@/lib/tool-options";

export type HideStyle = "black" | "pixelate" | "blur";
export type WatermarkSpot = "tl" | "tr" | "center" | "bl" | "br" | "tile";
export const neutralPhoto = {
  brightness: 100, contrast: 100, saturation: 100, warmth: 0,
  shadows: 0, highlights: 0, exposure: 0, fade: 0, vignette: 0,
};

export type PhotoFormat = "jpg" | "png" | "webp";

/** Every option set of the image tools that draw on a canvas, by its `kind` in ToolOptions. */
export type ImageToolOptions =
  | {
      kind: "photo-editor";
      layers: Layer[];
      crop: "original" | "square" | "wide" | "portrait";
      rotation: 0 | 90 | 180 | 270;
      flip: boolean;
      brightness: number;
      contrast: number;
      saturation: number;
      warmth: number;
      shadows: number;
      highlights: number;
      exposure: number;
      fade: number;
      vignette: number;
      format: PhotoFormat;
    }
  | {
      kind: "screenshot-studio";
      layers: Layer[];
      frame: "none" | "light" | "dark" | "phone" | "laptop" | "tablet" | "desktop";
      background: "sky" | "sunset" | "mint" | "solid" | "transparent" | "gradient" | "photo";
      preset?: SocialSizeId;
      endColor?: string;
      angle?: number;
      backdrop?: HTMLCanvasElement;
      color: string;
      padding: number;
      radius: number;
      shadow: number;
    }
  | { kind: "image-redact"; boxes: RatioBox[]; style: HideStyle }
  | {
      kind: "image-watermark";
      text: string;
      spot: WatermarkSpot;
      /** Letter height as a percent of the picture's shorter side. */
      size: number;
      /** 5-100. */
      opacity: number;
      color: string;
      rotation: number;
    }
  | ({ kind: "image-join" } & JoinSettings)
  | { kind: "image-split"; rows: number; cols: number }
  | ({ kind: "image-pdf" } & PageSetup)
  | {
      kind: "image-batch";
      format: PhotoFormat | "auto";
      quality: number;
      background: string;
      resize: boolean;
      maxEdge: number;
      prefix: string;
    }
  | {
      kind: "image-convert";
      format: PhotoFormat;
      /** 10-100; JPG and WebP only. */
      quality: number;
      /** Shown through see-through areas in a JPG, which has none. */
      background: string;
    }
  | {
      kind: "svg-png";
      mode: "scale" | "width";
      scale: number;
      width: number;
    }
  | {
      kind: "image-cutout";
      /** "auto" reads the background from the picture's edge. */
      colour: string;
      /** 0-100. */
      tolerance: number;
      reach: "everywhere" | "edges";
      trim: boolean;
    }
  | {
      kind: "image-mono";
      style: "gray" | "bw" | "dither";
      /** Two-tone only: pick the cut from each picture. */
      auto: boolean;
      /** Two-tone cut when auto is off, 1-99 percent of full brightness. */
      level: number;
    }
  | {
      kind: "image-round";
      shape: "circle" | "rounded";
      /** Percent of the shorter side, up to 50. */
      radius: number;
    }
  | {
      kind: "gif";
      delayMs: number;
      width: number;
      loop: boolean;
      fit: "fit" | "fill";
    }
  | {
      kind: "social";
      size: SocialSizeId;
      fit: "fit" | "fill";
      /** Fills the space around a fitted picture. "blur" uses the picture itself. */
      background: string;
    };

type Kind = ImageToolOptions["kind"];

export const IMAGE_DEFAULTS: { [K in Kind]: Extract<ImageToolOptions, { kind: K }> } = {
  "photo-editor": {
    kind: "photo-editor", layers: [], crop: "original", rotation: 0, flip: false,
    ...neutralPhoto, format: "png",
  },
  "screenshot-studio": {
    kind: "screenshot-studio", layers: [], frame: "dark", background: "sky", color: "#e2e8f0",
    padding: 9, radius: 2, shadow: 55,
  },
  "image-redact": { kind: "image-redact", boxes: [], style: "black" },
  "image-watermark": {
    kind: "image-watermark",
    text: "",
    spot: "tile",
    size: 6,
    opacity: 35,
    color: "#ffffff",
    rotation: -30,
  },
  "image-join": {
    kind: "image-join",
    direction: "vertical",
    columns: 2,
    gap: 0,
    background: "#ffffff",
    match: true,
  },
  "image-split": { kind: "image-split", rows: 3, cols: 3 },
  "image-pdf": { kind: "image-pdf", page: "fit", margin: "none" },
  "image-batch": { kind: "image-batch", format: "auto", quality: 85, background: "#ffffff", resize: true, maxEdge: 1920, prefix: "" },
  "image-convert": { kind: "image-convert", format: "jpg", quality: 90, background: "#ffffff" },
  "svg-png": { kind: "svg-png", mode: "scale", scale: 2, width: 1024 },
  "image-cutout": {
    kind: "image-cutout",
    colour: "auto",
    tolerance: 12,
    reach: "everywhere",
    trim: false,
  },
  "image-round": { kind: "image-round", shape: "circle", radius: 12 },
  "image-mono": { kind: "image-mono", style: "gray", auto: true, level: 50 },
  gif: { kind: "gif", delayMs: 500, width: 480, loop: true, fit: "fit" },
  social: { kind: "social", size: "ig-square", fit: "fill", background: "blur" },
};

export function isImageToolOptions(options: { kind: string }): options is ImageToolOptions {
  return Object.hasOwn(IMAGE_DEFAULTS, options.kind);
}

const within = (n: number, low: number, high: number) => Number.isFinite(n) && n >= low && n <= high;
const whole = (n: number, low: number, high: number) => Number.isInteger(n) && within(n, low, high);

/** A box smaller than this is a slip of the hand, not a choice. */
export const MIN_HIDE_BOX = 0.005;

export function imageOptionsReady(o: ImageToolOptions): boolean {
  switch (o.kind) {
    case "photo-editor":
      return [o.fade ?? 0, o.vignette ?? 0].every(v => within(v, 0, 100)) &&
        [o.brightness, o.contrast, o.saturation].every((v) => within(v, 0, 200)) &&
        [o.warmth, o.shadows, o.highlights, o.exposure].every((v) => within(v, -100, 100));
    case "screenshot-studio":
      return (o.background !== "photo" || !!o.backdrop) && within(o.padding, 0, 40) && within(o.radius, 0, 20) && within(o.shadow, 0, 100);
    case "image-redact":
      return o.boxes.some((b) => b.w >= MIN_HIDE_BOX && b.h >= MIN_HIDE_BOX);
    case "image-watermark":
      return o.text.trim().length > 0;
    case "image-join":
      return whole(o.columns, 1, 20) && within(o.gap, 0, 1000);
    case "image-split":
      return whole(o.rows, 1, 20) && whole(o.cols, 1, 20) && o.rows * o.cols > 1;
    case "image-batch":
      return (!o.resize || whole(o.maxEdge, 1, 16384)) && within(o.quality, 10, 100);
    case "image-convert":
      return within(o.quality, 10, 100);
    case "svg-png":
      return o.mode === "scale" ? within(o.scale, 0.1, 64) : whole(o.width, 1, 16384);
    case "image-cutout":
      return within(o.tolerance, 0, 100);
    case "image-round":
      return within(o.radius, 0, 50);
    case "image-mono":
      return o.style !== "bw" || o.auto || within(o.level, 1, 99);
    case "gif":
      return within(o.delayMs, 20, 60000) && whole(o.width, 16, 1920);
    case "image-pdf":
    case "social":
      return true;
  }
}

export function imageOptionsHint(o: ImageToolOptions): string {
  switch (o.kind) {
    case "photo-editor":
      return "Crops use the center of each photo. JPG fills transparent areas with white.";
    case "screenshot-studio":
      return "Padding and corners scale with each screenshot. The finished images are saved as PNGs.";
    case "image-redact":
      return "Drag over what you want hidden. Those pixels are replaced in the saved file, and its location data is dropped.";
    case "image-watermark":
      return "Type your text. It scales with each photo, so a batch looks the same at every size.";
    case "image-join":
      return "Pictures join in list order. Nothing is scaled up, so the result stays sharp.";
    case "image-split":
      return "Choose rows and columns. Each tile is saved as its own picture, numbered left to right.";
    case "image-pdf":
      return "Pictures become pages in list order. A multi-page TIFF keeps all its pages.";
    case "image-batch":
      return "Smaller photos keep their size. Animated images use the first frame. Download all to save multiple images as one ZIP.";
    case "image-convert":
      return "Opens JPG, PNG, WebP, AVIF, GIF, BMP, SVG and HEIC. An animated file gives its first frame.";
    case "svg-png":
      return "The drawing is redrawn at the new size, so it stays sharp. See-through areas stay see-through.";
    case "image-cutout":
      return "Works on plain backgrounds: logos, signatures, product shots on white. It does not cut people out of photos.";
    case "image-round":
      return "The corners become see-through, so the result is a PNG.";
    case "image-mono":
      return "Each picture keeps its size and file type. See-through areas stay see-through.";
    case "gif":
      return "Each picture is one frame, in list order. GIFs hold 256 colours per frame, so photos lose some shades.";
    case "social":
      return "The preview shows exactly what will be posted.";
  }
}
