/**
 * Turns an SVG into PDF shapes, so it stays sharp at any size. The browser does
 * the hard reading (styles, transforms); anything PDF shapes cannot match is
 * reported, and the caller saves a picture instead.
 */
import type { PDFDocument, PDFRef } from "@cantoo/pdf-lib";
import { num, type Matrix } from "./layout";
import { ellipsePath, parsePath, rectPath, type Segment } from "./svg-path";

export type SvgDrawing = {
  width: number;
  height: number;
  /** PDF drawing commands in SVG pixels, y pointing down. */
  commands: string;
  /** What the commands refer to by name. */
  states: Record<string, { ca: number; CA: number }>;
  shadings: Record<string, Gradient>;
};

type Stop = { at: number; colour: Rgb };
type Gradient = { type: 2 | 3; coords: number[]; stops: Stop[] };
type Rgb = [number, number, number];

/** Why a drawing cannot be kept as shapes, in words for the result note. */
class NeedsPicture extends Error {}

const SKIP = new Set(["defs", "title", "desc", "metadata", "style", "lineargradient", "radialgradient", "clippath", "symbol", "script", "filter", "mask", "marker", "pattern"]);
const GROUPS = new Set(["g", "a", "svg"]);
const MAX_SHAPES = 50_000;

const op = (matrix: Matrix | DOMMatrix) =>
  (Array.isArray(matrix) ? matrix : [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f]).map(num).join(" ") + " cm";

function pathOps(segments: Segment[], matrix?: DOMMatrix): string {
  const point = (x: number, y: number) =>
    matrix
      ? `${num(matrix.a * x + matrix.c * y + matrix.e)} ${num(matrix.b * x + matrix.d * y + matrix.f)}`
      : `${num(x)} ${num(y)}`;
  return segments
    .map((s) => {
      if (s[0] === "Z") return "h";
      if (s[0] === "C") return `${point(s[1], s[2])} ${point(s[3], s[4])} ${point(s[5], s[6])} c`;
      return `${point(s[1], s[2])} ${s[0] === "M" ? "m" : "l"}`;
    })
    .join("\n");
}

function readColour(text: string): { rgb: Rgb; alpha: number } | null {
  if (text === "none") return null;
  const match = /^rgba?\(([^)]+)\)$/.exec(text);
  const parts = match?.[1].split(/[\s,/]+/).map(Number) ?? [];
  if (parts.length < 3 || parts.some(Number.isNaN)) throw new NeedsPicture("a special fill");
  return { rgb: [parts[0] / 255, parts[1] / 255, parts[2] / 255], alpha: parts[3] ?? 1 };
}

function shapeSegments(el: SVGElement, win: Window): Segment[] {
  const size = (name: string) => (el as unknown as Record<string, SVGAnimatedLength>)[name].baseVal.value;
  switch (el.localName.toLowerCase()) {
    case "path":
      return parsePath(el.getAttribute("d") ?? "");
    case "rect": {
      const style = win.getComputedStyle(el);
      const [w, h] = [size("width"), size("height")];
      const radius = (value: string, side: number) =>
        value === "auto" ? null : value.endsWith("%") ? (parseFloat(value) / 100) * side : parseFloat(value) || 0;
      const rx = radius(style.rx, w);
      const ry = radius(style.ry, h);
      return parsePath(rectPath(size("x"), size("y"), w, h, rx ?? ry ?? 0, ry ?? rx ?? 0));
    }
    case "circle":
      return parsePath(ellipsePath(size("cx"), size("cy"), size("r"), size("r")));
    case "ellipse":
      return parsePath(ellipsePath(size("cx"), size("cy"), size("rx"), size("ry")));
    case "line":
      return [["M", size("x1"), size("y1")], ["L", size("x2"), size("y2")]];
    default: {
      const points = (el.getAttribute("points") ?? "").trim();
      return points ? parsePath(`M${points}${el.localName === "polygon" ? "z" : ""}`) : [];
    }
  }
}

const isShape = (name: string) => /^(path|rect|circle|ellipse|line|polyline|polygon)$/.test(name);

/** Swaps each `<use>` for a copy of what it points at. */
function inlineUses(root: Element) {
  const doc = root.ownerDocument;
  for (let round = 0; round < 8; round++) {
    const uses = [...root.querySelectorAll("use")];
    if (uses.length === 0) return;
    if (uses.length > 5000) break;
    for (const use of uses) {
      const id = (use.getAttribute("href") ?? use.getAttributeNS("http://www.w3.org/1999/xlink", "href") ?? "").replace(/^#/, "");
      const target = id ? doc.getElementById(id) : null;
      if (!target || target.contains(use) || ["symbol", "svg"].includes(target.localName)) break;
      const group = doc.createElementNS("http://www.w3.org/2000/svg", "g");
      for (const { name, value } of [...use.attributes]) {
        if (!/^(x|y|width|height|id|href|xlink:href|xmlns.*)$/.test(name)) group.setAttribute(name, value);
      }
      const [x, y] = [parseFloat(use.getAttribute("x") ?? "0") || 0, parseFloat(use.getAttribute("y") ?? "0") || 0];
      group.setAttribute("transform", `${use.getAttribute("transform") ?? ""} translate(${x} ${y})`);
      const copy = target.cloneNode(true) as Element;
      copy.removeAttribute("id");
      group.append(copy);
      use.replaceWith(group);
    }
  }
  if (root.querySelector("use")) throw new NeedsPicture("reused parts");
}

/** A hidden page with no scripts and no network, where the browser can work out the drawing's styles. */
async function sealedPage(width: number, height: number): Promise<HTMLIFrameElement> {
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-same-origin");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  frame.style.cssText = `position:fixed;left:-99999px;top:0;width:${Math.ceil(width)}px;height:${Math.ceil(height)}px;border:0;visibility:visible;pointer-events:none`;
  frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>html,body{margin:0}svg{display:block}</style>`;
  await new Promise<void>((resolve) => {
    frame.onload = () => resolve();
    document.body.append(frame);
  });
  return frame;
}

export async function readSvgShapes(svg: {
  text: string;
  width: number;
  height: number;
}): Promise<{ drawing: SvgDrawing } | { because: string }> {
  const frame = await sealedPage(svg.width, svg.height);
  try {
    const doc = frame.contentDocument!;
    const win = frame.contentWindow!;
    const parsed = new DOMParser().parseFromString(svg.text, "image/svg+xml").documentElement;
    const root = doc.importNode(parsed, true) as unknown as SVGSVGElement;
    doc.body.append(root);
    inlineUses(root);
    return { drawing: walk(root, win, svg.width, svg.height) };
  } catch (error) {
    if (error instanceof NeedsPicture) return { because: error.message };
    throw error;
  } finally {
    frame.remove();
  }
}

function walk(root: SVGSVGElement, win: Window, width: number, height: number): SvgDrawing {
  const out: string[] = [];
  const states: SvgDrawing["states"] = {};
  const shadings: SvgDrawing["shadings"] = {};
  const stateNames = new Map<string, string>();
  let shapes = 0;

  const alpha = (fill: number, stroke: number) => {
    const key = `${num(fill)} ${num(stroke)}`;
    let name = stateNames.get(key);
    if (!name) {
      name = `G${stateNames.size}`;
      stateNames.set(key, name);
      states[name] = { ca: fill, CA: stroke };
    }
    return `/${name} gs`;
  };
  const byUrl = (value: string): Element | null => {
    const id = /^url\(["']?#([^"')]+)["']?\)/.exec(value)?.[1];
    return id ? root.ownerDocument.getElementById(id) : null;
  };

  const clip = (el: SVGGraphicsElement, value: string): string => {
    const path = byUrl(value);
    if (path?.localName !== "clipPath" || path.getAttribute("clipPathUnits") === "objectBoundingBox" || path.hasAttribute("clip-path")) {
      throw new NeedsPicture("a special crop");
    }
    const base = DOMMatrix.fromMatrix(el.getCTM() ?? undefined);
    const own = (path as unknown as SVGGraphicsElement).transform.baseVal.consolidate();
    const outer = own ? base.multiply(DOMMatrix.fromMatrix(own.matrix)) : base;
    const pieces: string[] = [];
    let evenOdd = false;
    for (const child of path.children as unknown as Iterable<SVGGraphicsElement>) {
      if (!isShape(child.localName)) throw new NeedsPicture("a special crop");
      const turn = child.transform.baseVal.consolidate();
      pieces.push(pathOps(shapeSegments(child, win), turn ? outer.multiply(DOMMatrix.fromMatrix(turn.matrix)) : outer));
      evenOdd ||= win.getComputedStyle(child).clipRule === "evenodd";
    }
    // Nothing inside the crop means nothing shows.
    return pieces.some(Boolean) ? `${pieces.join("\n")}\n${evenOdd ? "W*" : "W"} n` : "0 0 0 0 re W n";
  };

  const gradientOf = (value: string, el: SVGGraphicsElement) => {
    const chain: Element[] = [];
    for (let g = byUrl(value); g && chain.length < 8 && !chain.includes(g); ) {
      chain.push(g);
      const href = g.getAttribute("href") ?? g.getAttributeNS("http://www.w3.org/1999/xlink", "href");
      g = href?.startsWith("#") ? root.ownerDocument.getElementById(href.slice(1)) : null;
    }
    const kind = chain[0]?.localName;
    if (kind !== "linearGradient" && kind !== "radialGradient") throw new NeedsPicture("a pattern fill");
    const attribute = (name: string) => chain.find((g) => g.hasAttribute(name))?.getAttribute(name) ?? null;
    if ((attribute("spreadMethod") ?? "pad") !== "pad") throw new NeedsPicture("a repeating gradient");
    const userSpace = attribute("gradientUnits") === "userSpaceOnUse";
    const length = (name: string, fallback: number, side: number) => {
      const text = attribute(name);
      if (text === null) return fallback * (userSpace ? side : 1);
      const value = parseFloat(text);
      return text.trim().endsWith("%") ? (value / 100) * (userSpace ? side : 1) : value;
    };
    const view = root.viewBox.baseVal;
    const [w, h] = [view?.width || width, view?.height || height];
    const diagonal = Math.hypot(w, h) / Math.SQRT2;
    let coords: number[];
    if (kind === "linearGradient") {
      coords = [length("x1", 0, w), length("y1", 0, h), length("x2", 1, w), length("y2", 0, h)];
    } else {
      const [cx, cy, r] = [length("cx", 0.5, w), length("cy", 0.5, h), length("r", 0.5, diagonal)];
      const fx = attribute("fx") === null ? cx : length("fx", 0, w);
      const fy = attribute("fy") === null ? cy : length("fy", 0, h);
      coords = [fx, fy, length("fr", 0, diagonal), cx, cy, r];
    }
    const stops: Stop[] = [];
    for (const stop of chain.find((g) => g.querySelector("stop"))?.querySelectorAll("stop") ?? []) {
      const style = win.getComputedStyle(stop);
      const colour = readColour(style.stopColor);
      if (!colour || colour.alpha * Number(style.stopOpacity) < 0.999) throw new NeedsPicture("a fading gradient");
      const offset = stop.getAttribute("offset") ?? "0";
      const at = Math.min(1, Math.max(0, parseFloat(offset) / (offset.trim().endsWith("%") ? 100 : 1) || 0));
      stops.push({ at: Math.max(at, stops.at(-1)?.at ?? 0), colour: colour.rgb });
    }
    if (stops.length === 0) return null;
    let matrix = new DOMMatrix();
    if (!userSpace) {
      const box = el.getBBox();
      if (!box.width || !box.height) return null;
      matrix = new DOMMatrix([box.width, 0, 0, box.height, box.x, box.y]);
    }
    const turn = attribute("gradientTransform");
    const list = turn ? (chain.find((g) => g.hasAttribute("gradientTransform")) as SVGGradientElement).gradientTransform.baseVal.consolidate() : null;
    if (list) matrix = matrix.multiply(DOMMatrix.fromMatrix(list.matrix));
    const name = `S${Object.keys(shadings).length}`;
    shadings[name] = { type: kind === "linearGradient" ? 2 : 3, coords, stops };
    return { name, matrix };
  };

  const visit = (el: SVGGraphicsElement, faded: number) => {
    const name = el.localName.toLowerCase();
    if (SKIP.has(name)) return;
    const style = win.getComputedStyle(el);
    if (style.display === "none") return;
    if (name === "text") throw new NeedsPicture("text");
    if (name === "image" || name === "foreignobject") throw new NeedsPicture("embedded pictures");
    if (/^(animate|set$)/.test(name)) throw new NeedsPicture("animation");
    if (name === "svg" && el !== (root as SVGGraphicsElement)) throw new NeedsPicture("nested drawings");
    if (!GROUPS.has(name) && !isShape(name)) throw new NeedsPicture("special parts");
    if (style.filter !== "none") throw new NeedsPicture("effects such as blur or shadow");
    if (/url\(/.test(style.mask) || el.hasAttribute("mask")) throw new NeedsPicture("a mask");
    if (style.mixBlendMode && style.mixBlendMode !== "normal") throw new NeedsPicture("blended colours");
    const see = Number(style.opacity);
    if (see === 0) return;
    const cropped = style.clipPath && style.clipPath !== "none";
    if (cropped) out.push("q", clip(el, style.clipPath));

    if (GROUPS.has(name)) {
      // Fading a group fades it as one, which only matches when it holds one shape.
      if (see < 1 && el.querySelectorAll("*").length > 1) throw new NeedsPicture("a see-through group");
      for (const child of el.children as unknown as Iterable<SVGGraphicsElement>) visit(child, faded * see);
    } else if (style.visibility === "visible") {
      if (++shapes > MAX_SHAPES) throw new NeedsPicture("too many shapes");
      shape(el, style, faded * see);
    }
    if (cropped) out.push("Q");
  };

  const shape = (el: SVGGraphicsElement, style: CSSStyleDeclaration, faded: number) => {
    const segments = shapeSegments(el, win);
    const matrix = el.getCTM();
    if (segments.length < 2 || !matrix) return;
    if ([style.markerStart, style.markerMid, style.markerEnd].some((m) => m && m !== "none")) throw new NeedsPicture("arrow heads or markers");
    const path = pathOps(segments);
    const odd = style.fillRule === "evenodd" ? "*" : "";
    const gradient = style.fill.startsWith("url(") ? gradientOf(style.fill, el) : null;
    const fill = style.fill.startsWith("url(") ? null : readColour(style.fill);
    const strokeWidth = parseFloat(style.strokeWidth);
    const stroke = strokeWidth > 0 ? readColour(style.stroke) : null;
    if (stroke && style.vectorEffect && style.vectorEffect !== "none") throw new NeedsPicture("special lines");
    if (stroke && (fill || gradient) && (faded < 1 || /^stroke/.test(style.paintOrder))) {
      throw new NeedsPicture(faded < 1 ? "a see-through outlined shape" : "special lines");
    }

    out.push("q", op(DOMMatrix.fromMatrix(matrix)));
    const fillAlpha = (fill?.alpha ?? 1) * Number(style.fillOpacity) * faded;
    const strokeAlpha = (stroke?.alpha ?? 1) * Number(style.strokeOpacity) * faded;
    if (fillAlpha < 1 || strokeAlpha < 1) out.push(alpha(fillAlpha, strokeAlpha));
    if (gradient) out.push("q", path, `W${odd} n`, op(gradient.matrix), `/${gradient.name} sh`, "Q");
    if (fill) out.push(`${fill.rgb.map(num).join(" ")} rg`, path, `f${odd}`);
    if (stroke) {
      const dashes = style.strokeDasharray === "none" ? [] : style.strokeDasharray.split(/[\s,]+/).map(parseFloat);
      if (style.strokeDasharray.includes("%") || style.strokeWidth.includes("%")) throw new NeedsPicture("special lines");
      const pattern = dashes.length % 2 ? [...dashes, ...dashes] : dashes;
      out.push(
        `${stroke.rgb.map(num).join(" ")} RG`,
        `${num(strokeWidth)} w`,
        `${Math.max(0, ["butt", "round", "square"].indexOf(style.strokeLinecap))} J`,
        `${Math.max(0, ["miter", "round", "bevel"].indexOf(style.strokeLinejoin))} j`,
        `${num(Math.max(1, Number(style.strokeMiterlimit) || 4))} M`,
        pattern.some((d) => d > 0) ? `[${pattern.map(num).join(" ")}] ${num(parseFloat(style.strokeDashoffset) || 0)} d` : "[] 0 d",
        path,
        "S",
      );
    }
    out.push("Q");
  };

  visit(root, 1);
  return { width, height, commands: out.join("\n"), states, shadings };
}

/** Adds what a drawing's commands refer to, as a page's resources. */
export function drawingResources(pdf: PDFDocument, { states, shadings }: SvgDrawing) {
  const { context } = pdf;
  const sorted = (stops: Stop[]): PDFRef | ReturnType<typeof context.obj> => {
    const piece = (a: Stop, b: Stop) => ({ FunctionType: 2, Domain: [0, 1], C0: a.colour, C1: b.colour, N: 1 });
    const all = [...stops];
    if (all[0].at > 0) all.unshift({ ...all[0], at: 0 });
    if (all.at(-1)!.at < 1 || all.length === 1) all.push({ ...all.at(-1)!, at: 1 });
    // Two stops at one spot are a hard edge; PDF wants bounds that only rise.
    for (let i = 1; i < all.length - 1; i++) all[i].at = Math.min(1 - 1e-5 * (all.length - i), Math.max(all[i].at, all[i - 1].at + 1e-5));
    const pieces = all.slice(1).map((stop, i) => piece(all[i], stop));
    return context.register(
      context.obj(
        pieces.length === 1
          ? pieces[0]
          : {
              FunctionType: 3,
              Domain: [0, 1],
              Functions: pieces,
              Bounds: all.slice(1, -1).map((stop) => stop.at),
              Encode: pieces.flatMap(() => [0, 1]),
            },
      ),
    );
  };
  return {
    ExtGState: Object.fromEntries(Object.entries(states).map(([name, s]) => [name, { Type: "ExtGState", ca: s.ca, CA: s.CA }])),
    Shading: Object.fromEntries(
      Object.entries(shadings).map(([name, g]) => [
        name,
        { ShadingType: g.type, ColorSpace: "DeviceRGB", Coords: g.coords, Function: sorted(g.stops), Extend: [true, true] },
      ]),
    ),
  };
}
