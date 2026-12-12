/**
 * Sound effects that work on a stream of small pieces, so an hour of audio
 * never sits in memory at once. A piece is one Float32Array per channel.
 */
export type Piece = Float32Array[];
export type Stream = AsyncIterable<Piece>;

const len = (p: Piece) => p[0]?.length ?? 0;
const cut = (p: Piece, from: number, to?: number): Piece => p.map((c) => c.subarray(from, to));

/** Loudest sample in the stream, 0 to 1 and over. */
export async function peakOf(source: Stream): Promise<number> {
  let peak = 0;
  for await (const piece of source) {
    for (const channel of piece) {
      for (let i = 0; i < channel.length; i++) {
        const v = Math.abs(channel[i]);
        if (v > peak) peak = v;
      }
    }
  }
  return peak;
}

/** Volume and fades. `total` is the stream's length in frames, so the end fade knows where to begin. */
export async function* gain(
  source: Stream,
  o: { gain: number; fadeIn: number; fadeOut: number; total: number },
): AsyncGenerator<Piece> {
  let at = 0;
  for await (const piece of source) {
    const n = len(piece);
    yield piece.map((channel) => {
      const out = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        const t = at + i;
        let g = o.gain;
        if (t < o.fadeIn) g *= t / o.fadeIn;
        if (o.total - t < o.fadeOut) g *= Math.max(0, (o.total - t) / o.fadeOut);
        out[i] = Math.max(-1, Math.min(1, channel[i] * g));
      }
      return out;
    });
    at += n;
  }
}

/** Cuts the stream into pieces of exactly `size` frames; the last one may be shorter. */
export async function* blocks(source: Stream, size: number): AsyncGenerator<Piece> {
  let held: Piece | null = null;
  let filled = 0;
  for await (const piece of source) {
    let from = 0;
    while (from < len(piece)) {
      held ??= piece.map(() => new Float32Array(size));
      const take = Math.min(size - filled, len(piece) - from);
      held.forEach((c, k) => c.set(piece[k].subarray(from, from + take), filled));
      filled += take;
      from += take;
      if (filled === size) {
        yield held;
        held = null;
        filled = 0;
      }
    }
  }
  if (held && filled) yield cut(held, 0, filled);
}

/**
 * Shortens every pause longer than `minPause` seconds to a short breath, and
 * trims the quiet start and end. `threshold` is in decibels below full level.
 */
export async function* removeSilence(
  source: Stream,
  rate: number,
  o: { threshold: number; minPause: number },
): AsyncGenerator<Piece> {
  const BLOCK = 0.01;
  const KEEP = 12; // blocks of quiet left on each side, so no word is clipped
  const size = Math.max(1, Math.round(rate * BLOCK));
  const limit = 10 ** (o.threshold / 20);
  const longest = Math.max(2 * KEEP, Math.round(o.minPause / BLOCK));
  let quiet: Piece[] = [];
  let long = false;
  let started = false;
  for await (const block of blocks(source, size)) {
    let loud = false;
    for (const channel of block) {
      let sum = 0;
      for (let i = 0; i < channel.length; i++) sum += channel[i] * channel[i];
      if (Math.sqrt(sum / channel.length) > limit) loud = true;
    }
    if (!loud) {
      quiet.push(block);
      if (quiet.length > longest) {
        // Only the two ends of a long pause are ever used; drop the middle as it grows.
        long = true;
        quiet.splice(KEEP, 1);
      }
      continue;
    }
    const cutShort = long || !started;
    const head = started && cutShort ? quiet.slice(0, KEEP) : cutShort ? [] : quiet;
    const tail = cutShort ? quiet.slice(Math.max(head.length, quiet.length - KEEP)) : [];
    yield* head;
    yield* tail;
    yield block;
    quiet = [];
    long = false;
    started = true;
  }
  if (started) yield* quiet.slice(0, KEEP);
}

/**
 * Changes the speed and keeps the pitch (WSOLA): overlapping windows are taken
 * faster or slower than they are laid down, each one nudged to where it best
 * continues the last.
 */
export async function* stretch(source: Stream, rate: number, speed: number): AsyncGenerator<Piece> {
  const hop = Math.round(rate * 0.02);
  const size = hop * 2;
  const reach = Math.round(rate * 0.01);
  const window = Float32Array.from({ length: size }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size));

  let buffer: Piece = [];
  let base = 0; // stream position of buffer[0]
  let end = 0; // stream position after the buffer
  let total = Infinity;
  const input = source[Symbol.asyncIterator]();

  const fill = async (until: number, keepFrom: number) => {
    while (end < until && total === Infinity) {
      const next = await input.next();
      if (next.done) {
        total = end;
        return;
      }
      const drop = Math.max(0, Math.min(keepFrom - base, end - base));
      buffer = next.value.map((channel, k) => {
        const old = buffer[k]?.subarray(drop) ?? new Float32Array(0);
        const joined = new Float32Array(old.length + channel.length);
        joined.set(old);
        joined.set(channel, old.length);
        return joined;
      });
      base += drop;
      end += len(next.value);
    }
  };
  const read = (channel: Float32Array, at: number) => channel[at - base] ?? 0;

  let tail: Piece | null = null; // second half of the last window, not yet complete
  let natural = 0; // where the last window would have gone on
  for (let k = 0; ; k++) {
    const aim = Math.round(k * hop * speed);
    await fill(Math.max(aim, natural) + size + reach + 1, Math.min(aim - reach, natural));
    if (aim >= total || buffer.length === 0) break;

    let best = aim;
    if (k > 0) {
      const score = (at: number, step: number) => {
        let dot = 0;
        let power = 1e-9;
        for (const channel of buffer) {
          for (let i = 0; i < hop; i += step) {
            const v = read(channel, at + i);
            dot += v * read(channel, natural + i);
            power += v * v;
          }
        }
        return dot / Math.sqrt(power);
      };
      let top = -Infinity;
      const search = (from: number, to: number, stride: number, step: number) => {
        for (let at = Math.max(0, from); at <= to; at += stride) {
          const s = score(at, step);
          if (s > top) {
            top = s;
            best = at;
          }
        }
      };
      search(aim - reach, aim + reach, 4, 4);
      top = -Infinity;
      search(best - 3, best + 3, 1, 2);
    }

    const piece = buffer.map((channel, c) => {
      const out = new Float32Array(hop);
      // The very first half has nothing to overlap with, so it is not faded.
      for (let i = 0; i < hop; i++) out[i] = tail ? tail[c][i] + read(channel, best + i) * window[i] : read(channel, best + i);
      return out;
    });
    tail = buffer.map((channel) => Float32Array.from({ length: hop }, (_, i) => read(channel, best + hop + i) * window[hop + i]));
    natural = best + hop;
    yield piece;
  }
}

/** Changes the sample rate (windowed sinc), so sounds recorded at different rates can share one file. */
export async function* resample(source: Stream, from: number, to: number): AsyncGenerator<Piece> {
  if (from === to) {
    yield* source;
    return;
  }
  const step = from / to;
  // Going down, the filter widens so that pitches the new rate cannot hold are removed, not folded back.
  const cutoff = Math.min(1, 1 / step) * 0.95;
  const reach = Math.ceil(24 / cutoff);
  const FINE = 256;
  const kernel = Float32Array.from({ length: reach * FINE + 2 }, (_, i) => {
    const x = i / FINE;
    if (x >= reach) return 0;
    const s = Math.PI * x * cutoff;
    return cutoff * (x === 0 ? 1 : Math.sin(s) / s) * (0.5 + 0.5 * Math.cos((Math.PI * x) / reach));
  });

  let buffer: Piece = [];
  let base = 0; // input position of buffer[0]
  let end = 0;
  let made = 0;
  const emit = (until: number): Piece => {
    const count = Math.max(0, until - made);
    const out = buffer.map((channel) => {
      const data = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const at = (made + i) * step;
        const first = Math.max(base, Math.ceil(at - reach));
        const last = Math.min(end - 1, Math.floor(at + reach));
        let sum = 0;
        for (let k = first; k <= last; k++) {
          const x = Math.abs(k - at) * FINE;
          const j = Math.floor(x);
          sum += channel[k - base] * (kernel[j] + (kernel[j + 1] - kernel[j]) * (x - j));
        }
        data[i] = sum;
      }
      return data;
    });
    made += count;
    return out;
  };

  for await (const piece of source) {
    const drop = Math.max(0, Math.min(Math.floor(made * step) - reach - 1 - base, end - base));
    buffer = piece.map((channel, c) => {
      const old = buffer[c]?.subarray(drop) ?? new Float32Array(0);
      const joined = new Float32Array(old.length + channel.length);
      joined.set(old);
      joined.set(channel, old.length);
      return joined;
    });
    base += drop;
    end += len(piece);
    const out = emit(Math.floor((end - reach - 1) / step));
    if (len(out)) yield out;
  }
  if (buffer.length) {
    const out = emit(Math.round(end / step));
    if (len(out)) yield out;
  }
}
