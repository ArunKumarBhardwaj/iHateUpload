/** SVG path data as plain moves, lines and cubic curves, which is all PDF knows. */

export type Segment =
  | ["M" | "L", number, number]
  | ["C", number, number, number, number, number, number]
  | ["Z"];

const ARGS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

/** Like the browser, a mistake ends the path at the last good piece. */
export function parsePath(d: string): Segment[] {
  const out: Segment[] = [];
  let at = 0;
  const skip = () => {
    while (at < d.length && /[\s,]/.test(d[at])) at++;
  };
  const number = (flag: boolean): number => {
    skip();
    const match = (flag ? /[01]/y : /[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y);
    match.lastIndex = at;
    const hit = match.exec(d);
    if (!hit) return NaN;
    at = match.lastIndex;
    return Number(hit[0]);
  };

  let x = 0;
  let y = 0;
  let startX = 0;
  let startY = 0;
  /** The last control point, which smooth curves mirror. */
  let cx = 0;
  let cy = 0;
  let before = "";
  let command = "";
  for (;;) {
    skip();
    if (at >= d.length) break;
    if (/[a-z]/i.test(d[at])) command = d[at++];
    else if (!command || /z/i.test(command)) break;
    const kind = command.toUpperCase();
    const count = ARGS[kind];
    if (count === undefined || (out.length === 0 && kind !== "M")) break;
    const v: number[] = [];
    for (let i = 0; i < count; i++) v.push(number(kind === "A" && (i === 3 || i === 4)));
    if (v.some(Number.isNaN)) break;
    if (command !== kind) {
      if (kind === "H") v[0] += x;
      else if (kind === "V") v[0] += y;
      else if (kind === "A") {
        v[5] += x;
        v[6] += y;
      } else for (let i = 0; i < count; i++) v[i] += i % 2 ? y : x;
    }
    const line = (nx: number, ny: number) => {
      out.push(["L", nx, ny]);
      [x, y] = [nx, ny];
    };
    const quad = (qx: number, qy: number, nx: number, ny: number) => {
      out.push(["C", x + (2 / 3) * (qx - x), y + (2 / 3) * (qy - y), nx + (2 / 3) * (qx - nx), ny + (2 / 3) * (qy - ny), nx, ny]);
      [cx, cy, x, y] = [qx, qy, nx, ny];
    };
    if (kind === "M") {
      out.push(["M", v[0], v[1]]);
      [x, y, startX, startY] = [v[0], v[1], v[0], v[1]];
      // More pairs after a move are lines.
      command = command === "M" ? "L" : "l";
    } else if (kind === "L") line(v[0], v[1]);
    else if (kind === "H") line(v[0], y);
    else if (kind === "V") line(x, v[0]);
    else if (kind === "C" || kind === "S") {
      const [x1, y1, ...rest] = kind === "C" ? v : [...(/[CS]/.test(before) ? [2 * x - cx, 2 * y - cy] : [x, y]), ...v];
      out.push(["C", x1, y1, rest[0], rest[1], rest[2], rest[3]]);
      [cx, cy, x, y] = rest;
    } else if (kind === "Q") quad(v[0], v[1], v[2], v[3]);
    else if (kind === "T") {
      const [qx, qy] = /[QT]/.test(before) ? [2 * x - cx, 2 * y - cy] : [x, y];
      quad(qx, qy, v[0], v[1]);
    } else if (kind === "A") {
      out.push(...arc(x, y, v));
      [x, y] = [v[5], v[6]];
    } else {
      out.push(["Z"]);
      [x, y] = [startX, startY];
    }
    before = kind;
  }
  return out;
}

/** The SVG spec's own route from end points to centre, then one curve per quarter turn. */
function arc(x0: number, y0: number, [rx0, ry0, turn, large, sweep, x1, y1]: number[]): Segment[] {
  if (x0 === x1 && y0 === y1) return [];
  if (!rx0 || !ry0) return [["L", x1, y1]];
  let rx = Math.abs(rx0);
  let ry = Math.abs(ry0);
  const phi = (turn * Math.PI) / 180;
  const cos = Math.cos(phi);
  const sin = Math.sin(phi);
  const dx = (x0 - x1) / 2;
  const dy = (y0 - y1) / 2;
  const px = cos * dx + sin * dy;
  const py = cos * dy - sin * dx;
  const stretch = (px * px) / (rx * rx) + (py * py) / (ry * ry);
  if (stretch > 1) {
    rx *= Math.sqrt(stretch);
    ry *= Math.sqrt(stretch);
  }
  const below = rx * rx * py * py + ry * ry * px * px;
  const root = Math.sqrt(Math.max(0, (rx * rx * ry * ry - below) / below)) * (large === sweep ? -1 : 1);
  const ox = (root * rx * py) / ry;
  const oy = (-root * ry * px) / rx;
  const centreX = cos * ox - sin * oy + (x0 + x1) / 2;
  const centreY = sin * ox + cos * oy + (y0 + y1) / 2;
  const from = Math.atan2((py - oy) / ry, (px - ox) / rx);
  let span = Math.atan2((-py - oy) / ry, (-px - ox) / rx) - from;
  if (sweep && span < 0) span += 2 * Math.PI;
  if (!sweep && span > 0) span -= 2 * Math.PI;
  const steps = Math.max(1, Math.ceil(Math.abs(span) / (Math.PI / 2) - 1e-9));
  const step = span / steps;
  const reach = (4 / 3) * Math.tan(step / 4);
  const point = (u: number, v: number) => [centreX + cos * rx * u - sin * ry * v, centreY + sin * rx * u + cos * ry * v];
  const out: Segment[] = [];
  for (let i = 0; i < steps; i++) {
    const a = from + i * step;
    const b = a + step;
    const [ax, ay] = point(Math.cos(a) - reach * Math.sin(a), Math.sin(a) + reach * Math.cos(a));
    const [bx, by] = point(Math.cos(b) + reach * Math.sin(b), Math.sin(b) - reach * Math.cos(b));
    const [ex, ey] = i === steps - 1 ? [x1, y1] : point(Math.cos(b), Math.sin(b));
    out.push(["C", ax, ay, bx, by, ex, ey]);
  }
  return out;
}

/** A rounded rectangle or ellipse as path data, so one parser draws everything. */
export function rectPath(x: number, y: number, w: number, h: number, rx: number, ry: number): string {
  if (w <= 0 || h <= 0) return "";
  const a = Math.min(rx, w / 2);
  const b = Math.min(ry, h / 2);
  if (a <= 0 || b <= 0) return `M${x} ${y}h${w}v${h}h${-w}z`;
  const corner = (dx: number, dy: number) => `a${a} ${b} 0 0 1 ${dx} ${dy}`;
  return `M${x + a} ${y}h${w - 2 * a}${corner(a, b)}v${h - 2 * b}${corner(-a, b)}h${2 * a - w}${corner(-a, -b)}v${2 * b - h}${corner(a, -b)}z`;
}

export function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  if (rx <= 0 || ry <= 0) return "";
  return `M${cx + rx} ${cy}A${rx} ${ry} 0 0 1 ${cx - rx} ${cy}A${rx} ${ry} 0 0 1 ${cx + rx} ${cy}z`;
}
