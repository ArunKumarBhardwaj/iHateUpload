import type { Look } from "./write";

export type TiffSize = 150 | 200 | 300 | 600 | "fax";

export type TiffOptions = {
  kind: "pdf-tiff";
  look: Look;
  size: TiffSize;
  /** One file holding every page, or one file a page. */
  output: "one" | "each";
  /** Empty converts every page. */
  range: string;
};

export const TIFF_DEFAULTS: TiffOptions = { kind: "pdf-tiff", look: "color", size: 300, output: "one", range: "" };

/** Fax lines are always this many dots wide, and fine mode is nearly square. */
export const FAX = { width: 1728, x: 204, y: 196 };

/** Pixels and dots per inch for a page of this size in points. */
export function tiffSize(widthPt: number, heightPt: number, size: TiffSize) {
  if (size === "fax") {
    return {
      width: FAX.width,
      height: Math.max(1, Math.round((heightPt * FAX.width * FAX.y) / (widthPt * FAX.x))),
      dpi: { x: FAX.x, y: FAX.y },
    };
  }
  const px = (pt: number) => Math.max(1, Math.round((pt * size) / 72));
  return { width: px(widthPt), height: px(heightPt), dpi: { x: size, y: size } };
}
