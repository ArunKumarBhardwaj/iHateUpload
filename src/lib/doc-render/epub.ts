/**
 * EPUB -> PDF. An EPUB is a ZIP of web pages with a reading order, so each page goes through the HTML
 * reader with the book's own style sheets, starts on a new sheet, and the book's contents become the
 * PDF's bookmarks. Nothing is fetched and scripts never run.
 */
import { openZip, safePath } from "@/lib/file-tools/zip";

import { parseHtml, type HNode } from "../word-to-pdf/html";
import type { Block, Para } from "../word-to-pdf/model";
import type { EngineOptions, OutlineEntry } from "./engine";
import { pageSpec, renderFlow, type FlowResult } from "./flow";
import { htmlToDoc } from "./html-doc";
import { MARGIN_PT, type DocConvertOptions } from "./options";

type El = Extract<HNode, { tag: string }>;

/** Elements by name, whatever their namespace prefix, in document order. */
function all(nodes: HNode[], name: string, out: El[] = []): El[] {
  for (const n of nodes) {
    if (!("tag" in n)) continue;
    if (n.tag.replace(/^.*:/, "") === name) out.push(n);
    all(n.children, name, out);
  }
  return out;
}
const kids = (n: El, name: string) => n.children.filter((c): c is El => "tag" in c && c.tag.replace(/^.*:/, "") === name);
const text = (n: HNode | undefined): string => (!n ? "" : "tag" in n ? n.children.map(text).join("") : n.text);
const words = (n: HNode | undefined) => text(n).replace(/\s+/g, " ").trim();

function decode(bytes: Uint8Array): string {
  const bom = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : undefined;
  const named = /^[^>]*encoding=["']([\w-]+)["']/.exec(new TextDecoder("latin1").decode(bytes.subarray(0, 200)))?.[1];
  try {
    return new TextDecoder(bom ?? named ?? "utf-8").decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

/** An address in `from` as a path from the top of the book, and the id after "#". */
function resolvePath(from: string, href: string): { path: string; id: string } {
  const [raw, id = ""] = href.split("#");
  let file = raw;
  try {
    file = decodeURIComponent(raw);
  } catch {
    /* a stray % is part of the name */
  }
  if (!file) return { path: from, id };
  const parts = file.startsWith("/") ? [] : from.split("/").slice(0, -1);
  for (const part of file.split("/")) {
    if (part === "..") parts.pop();
    else if (part && part !== ".") parts.push(part);
  }
  return { path: safePath(parts.join("/")), id };
}

type TocEntry = { title: string; level: number; path: string; id: string };
type Book = {
  title: string;
  author: string;
  /** reading order */
  pages: string[];
  toc: TocEntry[];
  cover?: string;
  mime: (path: string) => string;
  read: (path: string) => Uint8Array | undefined;
};

/** Scrambled fonts are normal in books people may read; any other lock means the text is encrypted. */
const FONT_LOCK = /idpf\.org\/2008\/embedding|ns\.adobe\.com\/pdf\/enc#RC/;

const IMAGE_MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", bmp: "image/bmp" };

export async function readEpub(data: Uint8Array): Promise<Book> {
  const bad = () => new Error("This file is not an EPUB book, or it is damaged.");
  const files = new Map<string, Uint8Array>();
  try {
    for (const f of await openZip(data)) files.set(f.name, f.data);
  } catch (error) {
    throw /2 GB|password/.test((error as Error).message) ? new Error(`This book ${(error as Error).message}.`) : bad();
  }
  // Some books name a file in other letters than they packed it under.
  const lower = new Map([...files.keys()].map((k) => [k.toLowerCase(), k]));
  const read = (path: string) => files.get(path) ?? files.get(lower.get(path.toLowerCase()) ?? "");
  const xml = (path: string) => {
    const bytes = read(path);
    return bytes ? parseHtml(decode(bytes)) : [];
  };

  const locks = all(xml("META-INF/encryption.xml"), "encryptionmethod").filter((m) => !FONT_LOCK.test(m.attrs.algorithm ?? ""));
  if (locks.length) {
    throw new Error("This book is copy-protected (DRM) by the shop it came from, so its pages can't be read here. A copy without protection will convert.");
  }

  const root = all(xml("META-INF/container.xml"), "rootfile")[0]?.attrs["full-path"] ?? [...files.keys()].find((k) => /\.opf$/i.test(k));
  const opfPath = root ? safePath(root) : "";
  const opf = xml(opfPath);
  const items = all(opf, "item").map((el) => ({
    id: el.attrs.id,
    path: resolvePath(opfPath, el.attrs.href ?? "").path,
    type: el.attrs["media-type"] ?? "",
    properties: (el.attrs.properties ?? "").split(/\s+/),
  }));
  const byId = new Map(items.map((i) => [i.id, i]));
  const isPage = (i: (typeof items)[number] | undefined): i is (typeof items)[number] => !!i && /x?html/i.test(i.type + i.path.split(".").pop()) && !!read(i.path);
  const spine = all(opf, "spine")[0];
  const refs = spine ? kids(spine, "itemref") : [];
  // linear="no" marks asides a reader opens from a link; they still belong in the PDF, after the rest.
  const order = [...refs.filter((r) => r.attrs.linear !== "no"), ...refs.filter((r) => r.attrs.linear === "no")].map((r) => byId.get(r.attrs.idref));
  const pages = [...new Set((order.some(isPage) ? order : items).filter(isPage).map((i) => i.path))];
  if (!pages.length) throw bad();

  const toc: TocEntry[] = [];
  const nav = items.find((i) => i.properties.includes("nav"));
  if (nav) {
    const navs = all(xml(nav.path), "nav");
    const list = navs.find((n) => n.attrs["epub:type"] === "toc") ?? navs[0];
    const walk = (ol: El, level: number) => {
      for (const li of kids(ol, "li")) {
        const label = kids(li, "a")[0] ?? kids(li, "span")[0];
        if (label) toc.push({ title: words(label), level, ...(label.attrs.href ? resolvePath(nav.path, label.attrs.href) : { path: "", id: "" }) });
        for (const sub of kids(li, "ol")) walk(sub, level + 1);
      }
    };
    for (const ol of list ? kids(list, "ol") : []) walk(ol, 1);
  }
  const ncx = byId.get(spine?.attrs.toc ?? "") ?? items.find((i) => i.type === "application/x-dtbncx+xml");
  if (!toc.length && ncx) {
    const walk = (parent: El, level: number) => {
      for (const point of kids(parent, "navpoint")) {
        toc.push({ title: words(kids(point, "navlabel")[0]), level, ...resolvePath(ncx.path, kids(point, "content")[0]?.attrs.src ?? "") });
        walk(point, level + 1);
      }
    };
    for (const map of all(xml(ncx.path), "navmap")) walk(map, 1);
  }

  const coverId = all(opf, "meta").find((m) => m.attrs.name === "cover")?.attrs.content;
  const cover = items.find((i) => i.properties.includes("cover-image")) ?? (coverId ? byId.get(coverId) : undefined);
  return {
    title: words(all(opf, "title")[0]),
    author: all(opf, "creator").map(words).filter(Boolean).join(", "),
    pages,
    toc,
    cover: cover && /^image\//.test(cover.type) ? cover.path : undefined,
    mime: (path) => items.find((i) => i.path === path)?.type || (IMAGE_MIME[path.split(".").pop()?.toLowerCase() ?? ""] ?? ""),
    read,
  };
}

const firstPara = (blocks: Block[]): Para | undefined => {
  for (const b of blocks) {
    if (b.kind === "para") return b;
    const inside = b.kind === "table" ? firstPara(b.rows.flatMap((r) => r.cells.flatMap((c) => c.blocks))) : undefined;
    if (inside) return inside;
  }
};

function* paras(blocks: Block[]): Generator<Para> {
  for (const b of blocks) {
    if (b.kind === "para") yield b;
    else if (b.kind === "table") for (const row of b.rows) for (const cell of row.cells) yield* paras(cell.blocks);
  }
}

export async function convertEpubToPdf(
  data: Uint8Array,
  name: string,
  o: DocConvertOptions,
  engine: Pick<EngineOptions, "loadFont" | "rasterise"> = {},
): Promise<FlowResult> {
  const book = await readEpub(data);
  const source = new Map(book.pages.map((path) => [path, decode(book.read(path)!)]));

  // A number for every place the contents or a link points at, so only those paragraphs carry one.
  const numbers = new Map<string, number>();
  const numberOf = (path: string, id: string) => {
    if (!source.has(path)) return undefined;
    const key = `${path}#${id}`;
    if (!numbers.has(key)) numbers.set(key, numbers.size + 1);
    return numbers.get(key);
  };
  const target = (from: string, href: string) => {
    if (/^[a-z][\w+.-]*:/i.test(href)) return undefined;
    const { path, id } = resolvePath(from, href);
    return numberOf(path, id);
  };
  // An entry whose exact place is missing still opens its chapter.
  const entries = book.toc.flatMap((e) => {
    const start = numberOf(e.path, "");
    return e.title && start !== undefined ? [{ title: e.title, level: e.level, places: [numberOf(e.path, e.id)!, start] }] : [];
  });
  for (const [path, html] of source) for (const m of html.matchAll(/<a\b[^>]*\shref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) target(path, m[1] ?? m[2]);

  let lost = 0;
  const load = (from: string, src: string) => {
    const { path } = resolvePath(from, src);
    const bytes = book.read(path);
    const mime = book.mime(path).replace("image/jpg", "image/jpeg");
    if (bytes && /^image\/(png|jpeg|gif|webp|bmp)$/.test(mime)) return { data: bytes, mime };
    if (!src.startsWith("data:")) lost++;
    return null;
  };

  const blocks: Block[] = [];
  const same = new Map<number, number>();
  for (const [path, raw] of source) {
    const ids = new Map<string, number>();
    for (const [key, n] of numbers) if (key.startsWith(`${path}#`)) ids.set(key.slice(path.length + 1), n);
    const whole = ids.get("");
    ids.delete("");
    const sheets = [...raw.matchAll(/<link\b[^>]*>/gi)]
      .filter(([tag]) => /stylesheet/i.test(tag) && !/alternate/i.test(tag))
      .map(([tag]) => /\shref\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1])
      .map((href) => (href ? book.read(resolvePath(path, href).path) : undefined));
    const html = raw
      // XHTML may close these in one tag, which would swallow the page in HTML.
      .replace(/<(script|style)\b[^>]*\/>/gi, "")
      // A cover is often a picture wrapped in SVG, to make it fill the screen.
      .replace(/<svg\b[^>]*>([\s\S]*?)<\/svg\s*>/gi, (svg, inside: string) => {
        const href = /<image\b[^>]*?href\s*=\s*["']([^"']+)["']/i.exec(inside)?.[1];
        if (!href) lost++;
        return href ? `<img src="${href.replace(/"/g, "&quot;")}"/>` : "";
      });
    const doc = await htmlToDoc(html, {
      css: sheets.map((s) => (s ? decode(s) : "")).join("\n"),
      size: o.fontSize,
      family: o.font,
      image: (src) => load(path, src),
      link: (href) => {
        const n = target(path, href);
        return n === undefined ? undefined : `#${n}`;
      },
      ids,
    });
    doc.same?.forEach((to, from) => same.set(from, to));
    if (!doc.blocks.length) continue;
    const first = firstPara(doc.blocks);
    if (whole !== undefined && first) {
      first.anchor ??= whole;
      same.set(whole, first.anchor);
    }
    if (blocks.length) blocks.push({ kind: "pagebreak" });
    blocks.push(...doc.blocks);
  }
  if (!blocks.length) throw new Error("There is nothing to print in this book.");

  if (book.cover) {
    const cover = load("", `/${book.cover}`);
    // Most books show the cover on their first page already.
    const shown = cover && [...paras(blocks.slice(0, 20))].some((p) => p.inlines.some((i) => i.kind === "image" && i.data === cover.data));
    if (cover && !shown) {
      blocks.unshift({ kind: "para", inlines: [{ kind: "image", ...cover, width: 0, height: 0 }], align: "center", heading: 0, indent: 0 }, { kind: "pagebreak" });
    }
  }

  for (const p of paras(blocks)) {
    if (!p.pre && o.lineSpacing !== 1) p.spacing = { ...p.spacing, line: p.spacing?.line ?? { kind: "mult", v: o.lineSpacing } };
    for (const i of p.inlines) {
      if (i.kind !== "text" || !i.style.href?.startsWith("#")) continue;
      const to = same.get(Number(i.style.href.slice(1)));
      i.style = { ...i.style, href: to === undefined ? undefined : `#${to}` };
    }
  }

  const title = book.title || name;
  const out = await renderFlow(blocks, pageSpec(o.paper, o.landscape, MARGIN_PT[o.margin]), {
    ...engine,
    title,
    author: book.author || undefined,
    footer: o.footer ? { text: title, pageNumbers: true } : undefined,
    outline: entries.flatMap(({ title, level, places }): OutlineEntry[] => {
      const anchor = places.map((n) => same.get(n)).find((n) => n !== undefined);
      return anchor === undefined ? [] : [{ title, level, anchor }];
    }),
  });
  if (lost) out.warnings.push(`${lost} drawing${lost === 1 ? "" : "s"} or picture${lost === 1 ? "" : "s"} could not be carried over.`);
  return out;
}
