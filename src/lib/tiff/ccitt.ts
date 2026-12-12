/**
 * Fax compression (ITU T.4 and T.6), both ways. Rows are packed eight pixels to
 * a byte, first pixel in the top bit, and a set bit is black.
 */

const WHITE =
  "00110101 000111 0111 1000 1011 1100 1110 1111 10011 10100 00111 01000 001000 000011 110100 110101 " +
  "101010 101011 0100111 0001100 0001000 0010111 0000011 0000100 0101000 0101011 0010011 0100100 0011000 00000010 00000011 00011010 " +
  "00011011 00010010 00010011 00010100 00010101 00010110 00010111 00101000 00101001 00101010 00101011 00101100 00101101 00000100 00000101 00001010 " +
  "00001011 01010010 01010011 01010100 01010101 00100100 00100101 01011000 01011001 01011010 01011011 01001010 01001011 00110010 00110011 00110100 " +
  // 64, 128 ... 1728
  "11011 10010 010111 0110111 00110110 00110111 01100100 01100101 01101000 01100111 011001100 011001101 011010010 011010011 011010100 011010101 " +
  "011010110 011010111 011011000 011011001 011011010 011011011 010011000 010011001 010011010 011000 010011011";

const BLACK =
  "0000110111 010 11 10 011 0011 0010 00011 000101 000100 0000100 0000101 0000111 00000100 00000111 000011000 " +
  "0000010111 0000011000 0000001000 00001100111 00001101000 00001101100 00000110111 00000101000 00000010111 00000011000 000011001010 000011001011 000011001100 000011001101 000001101000 000001101001 " +
  "000001101010 000001101011 000011010010 000011010011 000011010100 000011010101 000011010110 000011010111 000001101100 000001101101 000011011010 000011011011 000001010100 000001010101 000001010110 000001010111 " +
  "000001100100 000001100101 000001010010 000001010011 000000100100 000000110111 000000111000 000000100111 000000101000 000001011000 000001011001 000000101011 000000101100 000001011010 000001100110 000001100111 " +
  "0000001111 000011001000 000011001001 000001011011 000000110011 000000110100 000000110101 0000001101100 0000001101101 0000001001010 0000001001011 0000001001100 0000001001101 0000001110010 0000001110011 0000001110100 " +
  "0000001110101 0000001110110 0000001110111 0000001010010 0000001010011 0000001010100 0000001010101 0000001011010 0000001011011 0000001100100 0000001100101";

/** 1792, 1856 ... 2560, the same for both colours. */
const LONG =
  "00000001000 00000001100 00000001101 000000010010 000000010011 000000010100 000000010101 000000010110 000000010111 000000011100 000000011101 000000011110 000000011111";

type Code = { value: number; bits: number; length: number };

function codes(table: string): Code[] {
  return `${table} ${LONG}`.split(" ").map((text, i) => ({
    value: i < 64 ? i : (i - 63) * 64,
    bits: parseInt(text, 2),
    length: text.length,
  }));
}

const RUN_CODES = [codes(WHITE), codes(BLACK)];

const PASS = 100;
const HORIZONTAL = 101;
/** Vertical modes hold how far the change sits right of the one above it. */
const MODES: Code[] = (
  [
    [PASS, "0001"],
    [HORIZONTAL, "001"],
    [0, "1"],
    [1, "011"],
    [2, "000011"],
    [3, "0000011"],
    [-1, "010"],
    [-2, "000010"],
    [-3, "0000010"],
  ] as const
).map(([value, text]) => ({ value, bits: parseInt(text, 2), length: text.length }));

const mode = (value: number) => MODES.find((m) => m.value === value)!;

/** Fills `out` with the columns where the colour changes, starting from white, and returns how many. */
function changesIn(row: Uint8Array, start: number, width: number, out: Int32Array): number {
  let count = 0;
  let colour = 0;
  for (let x = 0; x < width; ) {
    const byte = row[start + (x >> 3)];
    if ((x & 7) === 0 && byte === (colour ? 0xff : 0)) {
      x += 8;
      continue;
    }
    if (((byte >> (7 - (x & 7))) & 1) !== colour) {
      out[count++] = x;
      colour ^= 1;
    }
    x++;
  }
  // Sentinels: "no further change" reads as the end of the row.
  out[count] = out[count + 1] = out[count + 2] = width;
  return count;
}

class BitWriter {
  private bytes = new Uint8Array(1 << 14);
  private at = 0;
  private held = 0;
  private count = 0;

  put({ bits, length }: { bits: number; length: number }) {
    this.held = (this.held << length) | bits;
    this.count += length;
    while (this.count >= 8) {
      if (this.at === this.bytes.length) {
        const bigger = new Uint8Array(this.bytes.length * 2);
        bigger.set(this.bytes);
        this.bytes = bigger;
      }
      this.count -= 8;
      this.bytes[this.at++] = (this.held >> this.count) & 0xff;
      this.held &= (1 << this.count) - 1;
    }
  }

  finish(): Uint8Array {
    if (this.count > 0) this.put({ bits: 0, length: 8 - this.count });
    return this.bytes.slice(0, this.at);
  }
}

function putRun(out: BitWriter, colour: number, run: number) {
  const table = RUN_CODES[colour];
  while (run >= 2560) {
    out.put(table[63 + 40]);
    run -= 2560;
  }
  if (run >= 64) {
    out.put(table[63 + (run >> 6)]);
    run &= 63;
  }
  out.put(table[run]);
}

/** Group 4: every row is written as its difference from the row above. */
export function encodeG4(packed: Uint8Array, width: number, height: number): Uint8Array {
  const out = new BitWriter();
  const stride = (width + 7) >> 3;
  let above = new Int32Array(width + 4).fill(width);
  let here = new Int32Array(width + 4);
  for (let y = 0; y < height; y++) {
    changesIn(packed, y * stride, width, here);
    let a0 = -1;
    let colour = 0;
    let h = 0;
    let r = 0;
    while (a0 < width) {
      while (here[h] < width && (here[h] <= a0 || (h & 1) !== colour)) h++;
      const a1 = here[h];
      // b1: first change above, past a0, towards the opposite colour.
      while (r > 0 && above[r - 1] > a0) r--;
      while (above[r] < width && (above[r] <= a0 || (r & 1) !== colour)) r++;
      const b1 = above[r];
      const b2 = b1 < width ? above[r + 1] : width;
      if (b2 < a1) {
        out.put(mode(PASS));
        a0 = b2;
      } else if (Math.abs(a1 - b1) <= 3) {
        out.put(mode(a1 - b1));
        a0 = a1;
        colour ^= 1;
      } else {
        const a2 = a1 < width ? here[h + 1] : width;
        out.put(mode(HORIZONTAL));
        putRun(out, colour, a1 - Math.max(a0, 0));
        putRun(out, colour ^ 1, a2 - a1);
        a0 = a2;
      }
    }
    [above, here] = [here, above];
  }
  const endOfLine = { bits: 1, length: 12 };
  out.put(endOfLine);
  out.put(endOfLine);
  return out.finish();
}

/** Looks a code up by the next 13 bits: value times 16 plus its length, 0 for no code. */
function lookup(list: Code[]): Int32Array {
  const table = new Int32Array(1 << 13);
  for (const { value, bits, length } of list) {
    const spare = 13 - length;
    // Offset keeps the negative vertical modes positive.
    table.fill((value + 8) * 16 + length, bits << spare, (bits + 1) << spare);
  }
  return table;
}

let tables: { runs: Int32Array[]; modes: Int32Array } | null = null;

export type FaxCoding = {
  /** 2 is plain rows, 3 is Group 3, 4 is Group 4: the TIFF compression numbers. */
  scheme: 2 | 3 | 4;
  /** Group 3 rows that may lean on the row above. */
  twoDimensional?: boolean;
};

/**
 * Damaged rows end the picture instead of failing it: what was read so far is
 * kept, and `rows` says how many that was.
 */
export function decodeFax(
  data: Uint8Array,
  width: number,
  height: number,
  coding: FaxCoding,
): { packed: Uint8Array; rows: number } {
  tables ??= { runs: RUN_CODES.map(lookup), modes: lookup(MODES) };
  const { runs, modes } = tables;
  const stride = (width + 7) >> 3;
  const packed = new Uint8Array(stride * height);
  const totalBits = data.length * 8;
  let pos = 0;

  const peek = (n: number) => {
    const i = pos >> 3;
    const word = ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
    return (word >> (24 - (pos & 7) - n)) & ((1 << n) - 1);
  };
  const read = (table: Int32Array): number | null => {
    const hit = table[peek(13)];
    if (!hit || pos >= totalBits) return null;
    pos += hit & 15;
    return (hit >> 4) - 8;
  };
  const readRun = (colour: number): number | null => {
    let total = 0;
    for (;;) {
      const part = read(runs[colour]);
      if (part === null) return null;
      total += part;
      if (part < 64) return total;
    }
  };
  /** Skips fill bits and one end-of-line mark, if that is what comes next. */
  const skipEol = (): boolean => {
    let p = pos;
    let zeros = 0;
    while (p < totalBits && !((data[p >> 3] >> (7 - (p & 7))) & 1)) {
      p++;
      zeros++;
    }
    if (zeros < 11 || p >= totalBits) return false;
    pos = p + 1;
    return true;
  };

  let above = new Int32Array(width + 4).fill(width);
  let here = new Int32Array(width + 4);

  const flatRow = (): number | null => {
    let x = 0;
    let colour = 0;
    let n = 0;
    while (x < width) {
      const run = readRun(colour);
      if (run === null) return null;
      x = Math.min(width, x + run);
      here[n++] = x;
      colour ^= 1;
    }
    return n;
  };

  const leaningRow = (): number | null => {
    let a0 = 0;
    let first = true;
    let colour = 0;
    let n = 0;
    let r = 0;
    while (a0 < width) {
      while (r > 0 && above[r - 1] > a0) r--;
      while (above[r] < width && ((first ? above[r] < a0 : above[r] <= a0) || (r & 1) !== colour)) r++;
      const b1 = above[r];
      const step = read(modes);
      if (step === null) return null;
      if (step === PASS) {
        a0 = b1 < width ? above[r + 1] : width;
      } else if (step === HORIZONTAL) {
        const one = readRun(colour);
        const two = one === null ? null : readRun(colour ^ 1);
        if (one === null || two === null) return null;
        here[n++] = Math.min(width, a0 + one);
        a0 = Math.min(width, a0 + one + two);
        here[n++] = a0;
      } else {
        a0 = Math.min(width, Math.max(0, b1 + step));
        here[n++] = a0;
        colour ^= 1;
      }
      first = false;
      if (n > width + 2) return null;
    }
    return n;
  };

  let y = 0;
  for (; y < height; y++) {
    let flat = coding.scheme !== 4;
    if (coding.scheme === 2) pos = (pos + 7) & ~7;
    if (coding.scheme === 3) {
      const marked = skipEol();
      if (coding.twoDimensional && marked) flat = peek(1) === 1;
      if (coding.twoDimensional && marked) pos++;
    }
    const n = flat ? flatRow() : leaningRow();
    if (n === null) break;
    here[n] = here[n + 1] = here[n + 2] = width;
    for (let i = 0; i < n; i += 2) {
      blacken(packed, y * stride, here[i], here[i + 1]);
    }
    [above, here] = [here, above];
  }
  return { packed, rows: y };
}

function blacken(packed: Uint8Array, start: number, from: number, to: number) {
  while (from < to && from & 7) {
    packed[start + (from >> 3)] |= 0x80 >> (from & 7);
    from++;
  }
  if (to - from >= 8) {
    packed.fill(0xff, start + (from >> 3), start + (to >> 3));
    from = to & ~7;
  }
  while (from < to) {
    packed[start + (from >> 3)] |= 0x80 >> (from & 7);
    from++;
  }
}
