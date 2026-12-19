/** Pure decisions for Merge Videos, kept apart from WebCodecs so they can be tested. */
import { evenSize, shrinkTo } from "./settings";

/** Past 1080p, joining in a tab gets slow and the file huge for little gain. */
export const MERGE_MAX_SIDE = 1080;

/**
 * Every clip is fitted into the first clip's frame, the way people expect when they pick
 * the first clip: an upright phone video stays upright, and other clips get black bars.
 */
export function mergeFrame(first: { width: number; height: number }): { width: number; height: number } {
  return shrinkTo(first.width, first.height, MERGE_MAX_SIDE) ?? evenSize(first) ?? first;
}

/**
 * Where each clip starts in the joined video. A clip lasts from its first picture to the end
 * of its last one; sound past that is cut, and a clip without sound gets silence.
 */
export function clipStarts(lengths: number[]): number[] {
  const starts: number[] = [];
  let at = 0;
  for (const length of lengths) {
    starts.push(at);
    at += Math.max(0, length);
  }
  return starts;
}
