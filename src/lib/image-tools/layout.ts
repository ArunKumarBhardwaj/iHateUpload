/** Where pictures go: joining several into one, cutting one into tiles, fitting one into a frame. */

export type Size = { width: number; height: number };
export type Placed = { x: number; y: number; width: number; height: number };

export type JoinSettings = {
  direction: "vertical" | "horizontal" | "grid";
  columns: number;
  /** Pixels between pictures, at full size. */
  gap: number;
  background: string;
  /** Scale pictures so their edges line up. Off keeps every picture at its own size. */
  match: boolean;
};

export function planJoin(
  sizes: Size[],
  s: Pick<JoinSettings, "direction" | "columns" | "gap" | "match">,
): Size & { placed: Placed[] } {
  if (sizes.length === 0) return { width: 1, height: 1, placed: [] };
  if (s.direction === "grid") {
    const columns = Math.max(1, Math.min(s.columns, sizes.length));
    const rows = Math.ceil(sizes.length / columns);
    const cellW = Math.max(...sizes.map((p) => p.width));
    const cellH = Math.max(...sizes.map((p) => p.height));
    const placed = sizes.map((p, i) => {
      const scale = s.match ? Math.min(cellW / p.width, cellH / p.height) : 1;
      const width = p.width * scale;
      const height = p.height * scale;
      return {
        x: (i % columns) * (cellW + s.gap) + (cellW - width) / 2,
        y: Math.floor(i / columns) * (cellH + s.gap) + (cellH - height) / 2,
        width,
        height,
      };
    });
    return {
      width: columns * cellW + (columns - 1) * s.gap,
      height: rows * cellH + (rows - 1) * s.gap,
      placed,
    };
  }
  const vertical = s.direction === "vertical";
  // The smallest edge wins, so nothing is blown up past its own pixels.
  const shared = Math.min(...sizes.map((p) => (vertical ? p.width : p.height)));
  const scaled = sizes.map((p) => {
    const k = s.match ? shared / (vertical ? p.width : p.height) : 1;
    return { width: p.width * k, height: p.height * k };
  });
  const across = Math.max(...scaled.map((p) => (vertical ? p.width : p.height)));
  let along = 0;
  const placed = scaled.map((p) => {
    const at = along;
    along += (vertical ? p.height : p.width) + s.gap;
    return vertical
      ? { x: (across - p.width) / 2, y: at, ...p }
      : { x: at, y: (across - p.height) / 2, ...p };
  });
  along -= s.gap;
  return vertical
    ? { width: across, height: along, placed }
    : { width: along, height: across, placed };
}

/** Whole-pixel tiles that cover the picture exactly, row by row. */
export function planTiles(width: number, height: number, rows: number, cols: number) {
  const cut = (total: number, parts: number, i: number) => Math.round((total * i) / parts);
  const tiles: (Placed & { row: number; col: number })[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = cut(width, cols, col);
      const y = cut(height, rows, row);
      tiles.push({
        row,
        col,
        x,
        y,
        width: cut(width, cols, col + 1) - x,
        height: cut(height, rows, row + 1) - y,
      });
    }
  }
  return tiles;
}

/** `fit` shows the whole picture, `fill` covers the frame and crops what hangs over. */
export function placeInFrame(source: Size, frame: Size, mode: "fit" | "fill"): Placed {
  const pick = mode === "fit" ? Math.min : Math.max;
  const scale = pick(frame.width / source.width, frame.height / source.height);
  const width = source.width * scale;
  const height = source.height * scale;
  return { x: (frame.width - width) / 2, y: (frame.height - height) / 2, width, height };
}

export const SOCIAL_SIZES = [
  { id: "ig-square", title: "Instagram post", width: 1080, height: 1080 },
  { id: "ig-portrait", title: "Instagram portrait", width: 1080, height: 1350 },
  { id: "ig-story", title: "Story / Reel / Short", width: 1080, height: 1920 },
  { id: "x-post", title: "X post", width: 1600, height: 900 },
  { id: "x-header", title: "X header", width: 1500, height: 500 },
  { id: "li-post", title: "LinkedIn post", width: 1200, height: 627 },
  { id: "li-banner", title: "LinkedIn banner", width: 1584, height: 396 },
  { id: "yt-thumb", title: "YouTube thumbnail", width: 1280, height: 720 },
  { id: "yt-banner", title: "YouTube banner", width: 2560, height: 1440 },
  { id: "og", title: "Link preview (OG)", width: 1200, height: 630 },
] as const;

export type SocialSizeId = (typeof SOCIAL_SIZES)[number]["id"];
