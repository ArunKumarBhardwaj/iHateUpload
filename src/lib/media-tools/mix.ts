/** Sound plumbing for Add Audio to Video: pure streams, so it runs and is tested without a browser. */

import { blocks, type Piece, type Stream } from "./dsp";

/** Seconds of fade when the music is cut short at the end of the video. */
export const CUT_FADE = 2;
/** Music under the video's own sound sits about 9 dB lower, loud enough to hear, quiet enough to talk over. */
export const UNDER = 0.35;

/** Any channel count as two: mono is copied to both sides, extra channels beyond two are dropped. */
export async function* stereo(source: Stream): AsyncGenerator<Piece> {
  for await (const piece of source) {
    if (piece.length === 2) yield piece;
    else if (piece.length === 1) yield [piece[0], piece[0]];
    else if (piece.length > 2) yield [piece[0], piece[1]];
  }
}

/**
 * Exactly `total` frames: the source is played again from the start while `loop` is on,
 * and the last `fade` frames fade out when the music is cut. With no loop a short source just ends.
 */
export async function* fit(
  open: () => Stream,
  total: number,
  { loop, fade }: { loop: boolean; fade: number },
): AsyncGenerator<Piece> {
  let at = 0;
  for (let round = 0; at < total; round++) {
    let gave = 0;
    for await (const piece of open()) {
      const n = Math.min(piece[0].length, total - at);
      if (n <= 0) break;
      yield piece.map((c) => {
        const out = c.slice(0, n);
        for (let i = 0; i < n; i++) {
          const left = total - (at + i);
          if (left < fade) out[i] *= left / fade;
        }
        return out;
      });
      at += n;
      gave += n;
    }
    // An empty source would loop forever.
    if (!loop || gave === 0) return;
  }
}

/** Exactly `total` stereo frames: a source that ends early is followed by silence. */
export async function* padded(source: Stream, total: number, size = 48000): AsyncGenerator<Piece> {
  let at = 0;
  for await (const piece of fit(() => source, total, { loop: false, fade: 0 })) {
    at += piece[0].length;
    yield piece;
  }
  while (at < total) {
    const n = Math.min(size, total - at);
    at += n;
    yield [new Float32Array(n), new Float32Array(n)];
  }
}

/** How the music fits the video, for the note under the result. */
export function plan(musicSeconds: number, videoSeconds: number, loop: boolean) {
  if (musicSeconds >= videoSeconds) return { plays: 1, cut: musicSeconds - videoSeconds > 0.05, short: false };
  if (!loop) return { plays: 1, cut: false, short: true };
  return { plays: Math.ceil(videoSeconds / musicSeconds - 1e-9), cut: videoSeconds % musicSeconds > 0.05, short: false };
}

/** Two streams added frame by frame, `b` scaled by `bGain`. Either may end first; the other carries on. */
export async function* mix(a: Stream, b: Stream, bGain: number, size = 4096): AsyncGenerator<Piece> {
  const A = blocks(a, size)[Symbol.asyncIterator]();
  const B = blocks(b, size)[Symbol.asyncIterator]();
  for (;;) {
    const [x, y] = await Promise.all([A.next(), B.next()]);
    if (x.done && y.done) return;
    const pa = x.done ? null : x.value;
    const pb = y.done ? null : y.value;
    const n = Math.max(pa?.[0].length ?? 0, pb?.[0].length ?? 0);
    const channels = Math.max(pa?.length ?? 0, pb?.length ?? 0);
    yield Array.from({ length: channels }, (_, k) => {
      const out = new Float32Array(n);
      const ca = pa?.[k] ?? pa?.[0];
      const cb = pb?.[k] ?? pb?.[0];
      for (let i = 0; i < n; i++) {
        const v = (ca && i < ca.length ? ca[i] : 0) + (cb && i < cb.length ? cb[i] * bGain : 0);
        out[i] = v > 1 ? 1 : v < -1 ? -1 : v;
      }
      return out;
    });
  }
}
