/** Longest side of the MP4. Bigger GIFs are scaled down to it. */
export const MAX_SIDE = 1920;
/** Small GIFs are blown up by whole steps until about this size, so phones do not show a postage stamp. */
export const SMALL_SIDE = 480;

/**
 * The MP4's size: scaled down to MAX_SIDE, or up by a whole factor (pixels stay square and sharp),
 * then made even, as H.264 needs.
 */
export function videoSize(width: number, height: number): { width: number; height: number; sharp: boolean } {
  const long = Math.max(width, height);
  const scale = long > MAX_SIDE ? MAX_SIDE / long : Math.max(1, Math.floor(SMALL_SIDE / long));
  const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);
  return { width: even(width * scale), height: even(height * scale), sharp: scale >= 1 };
}
