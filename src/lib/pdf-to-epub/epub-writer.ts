/**
 * The shared document model as an EPUB 3 book: a cover, one file per chapter (cut at the headings),
 * a contents page, and the older contents file (NCX) that EPUB 2 readers look for.
 */
import { zipSync, strToU8, type Zippable } from "fflate";

import { allParagraphs, anchorId, esc, plain, reflowParts } from "@/lib/pdf-to-html/html-writer";
import type { Block, DocModel, MediaFile, ParagraphBlock } from "@/lib/pdf-to-word/model";

export type BookInfo = {
  title?: string;
  author?: string;
  /** JPEG of the cover. */
  cover?: Uint8Array;
  /** Made unique per book; passed in so tests get the same file every time. */
  id: string;
  modified: Date;
};

export type BookResult = { bytes: Uint8Array; chapters: number; title: string };

type Entry = { title: string; level: number; href: string };

/** Readers slow down, or refuse, when one chapter file gets much bigger than this. */
const CHAPTER_CHARS = 150_000;

const levelOf = (b: Block) => (b.type === "p" && b.style && plain(b.runs).trim() ? Number(b.style.slice(-1)) : 0);
const charsOf = (b: Block) => allParagraphs([b]).reduce((n, p) => n + p.runs.reduce((m, r) => m + r.text.length, 0), 0);

/**
 * Cuts the document at its main headings: the highest level that gives two or more chapters. A title
 * followed straight away by the first chapter's heading stays with it.
 */
export function splitChapters(blocks: Block[]): Block[][] {
  const levels = blocks.map(levelOf);
  let cut = 0;
  for (let level = 1; level <= 6 && !cut; level++) if (levels.filter((l) => l && l <= level).length > 1) cut = level;
  const chapters: Block[][] = [[]];
  let size = 0;
  blocks.forEach((block, i) => {
    const current = chapters[chapters.length - 1];
    const heading = levels[i] > 0 && levels[i] <= cut;
    const onlyHeadings = current.every((b) => levelOf(b) > 0);
    const full = size > CHAPTER_CHARS && !(block.type === "p" && block.list);
    if (current.length && ((heading && !onlyHeadings) || full)) {
      chapters.push([]);
      size = 0;
    }
    chapters[chapters.length - 1].push(block);
    size += charsOf(block);
  });
  return chapters.filter((c) => c.length);
}

const CSS = `body{margin:0 5%;line-height:1.5;overflow-wrap:break-word}
h1,h2,h3,h4,h5,h6{line-height:1.25;margin:1.4em 0 .5em;page-break-after:avoid;break-after:avoid}
h1{font-size:1.6em}h2{font-size:1.35em}h3{font-size:1.15em}h4,h5,h6{font-size:1em}
p{margin:0 0 .8em}
ul,ol{margin:0 0 .8em;padding-left:1.6em}
img{max-width:100%;height:auto;display:block;margin:1em auto}
table{border-collapse:collapse;margin:1em 0;font-size:.9em}
td p,th p{margin:0}
table:not(.plain) th,table:not(.plain) td{border:1px solid #999}
th,td{padding:.3em .5em;text-align:left;vertical-align:top}
.c{text-align:center}.r{text-align:right}
.cover{margin:0;text-align:center}.cover img{max-height:100%;margin:0 auto}
`;

/** Characters XML does not allow at all, even written as numbers. */
const NOT_XML = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g;

/** The writer's HTML as XHTML. Text is escaped, so every `<` starts a tag and every `>` ends one. */
function xhtml(html: string): string {
  return html
    .replace(NOT_XML, "")
    .replace(/&emsp;/g, "&#8195;")
    .replace(/<(img|br|col|hr)\b([^>]*?)\s*\/?>/g, "<$1$2/>")
    // Near-black text takes the reader's own colour, or it vanishes on a dark page.
    .replace(/<span style="color:#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})">/g, (tag, r, g, b) =>
      [r, g, b].every((v) => parseInt(v, 16) < 0x50) ? "<span>" : tag,
    );
}

function page(title: string, lang: string, dir: string, body: string, attrs = ""): string {
  return (
    `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n` +
    `<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="${esc(lang)}" xml:lang="${esc(lang)}" dir="${dir}">\n` +
    `<head><meta charset="UTF-8"/><title>${esc(title)}</title><link rel="stylesheet" type="text/css" href="style.css"/></head>\n` +
    `<body${attrs}>\n${body}\n</body>\n</html>\n`
  );
}

type Node = Entry & { children: Node[] };

function tree(entries: Entry[]): Node[] {
  const root: Node[] = [];
  const stack: Node[] = [];
  for (const entry of entries) {
    const node = { ...entry, children: [] };
    while (stack.length && stack[stack.length - 1].level >= entry.level) stack.pop();
    (stack[stack.length - 1]?.children ?? root).push(node);
    stack.push(node);
  }
  return root;
}

const navList = (nodes: Node[]): string =>
  `<ol>${nodes.map((n) => `<li><a href="${n.href}">${esc(n.title)}</a>${n.children.length ? navList(n.children) : ""}</li>`).join("")}</ol>`;

function ncxPoints(nodes: Node[], next: () => number): string {
  return nodes
    .map((n) => {
      const i = next();
      return `<navPoint id="n${i}" playOrder="${i}"><navLabel><text>${esc(n.title)}</text></navLabel><content src="${n.href}"/>${ncxPoints(n.children, next)}</navPoint>`;
    })
    .join("");
}

export function writeEpub(model: DocModel, media: Record<string, MediaFile>, name: string, info: BookInfo): BookResult {
  const blocks = model.sections.flatMap((s) => s.blocks);
  // Every heading gets an id, so the contents can point at it.
  const headings = blocks.filter((b): b is ParagraphBlock => levelOf(b) > 0);
  headings.forEach((h, i) => (h.bookmarks ??= []).push(`toc-${i + 1}`));

  const parts = reflowParts(model, name);
  const title = info.title?.trim() || parts.title;
  const author = info.author?.trim() || model.properties?.author?.trim();
  const chapters = splitChapters(blocks);
  const fileOf = new Map<string, string>();
  const chapterName = (i: number) => `chapter-${i + 1}.xhtml`;
  chapters.forEach((c, i) => {
    for (const p of allParagraphs(c)) for (const b of p.bookmarks ?? []) fileOf.set(anchorId(b), chapterName(i));
  });

  const files: Zippable = {};
  const manifest: string[] = [];
  const spine: string[] = [];
  const add = (path: string, data: Uint8Array, type: string, id: string, extra = "") => {
    // Pictures are packed already.
    files[`OEBPS/${path}`] = [data, { level: type.startsWith("image/") ? 0 : 6 }];
    manifest.push(`<item id="${id}" href="${path}" media-type="${type}"${extra}/>`);
  };

  add("style.css", strToU8(CSS), "text/css", "css");
  if (info.cover) {
    add("images/cover.jpg", info.cover, "image/jpeg", "cover-image", ' properties="cover-image"');
    add("cover.xhtml", strToU8(page(title, parts.lang, parts.dir, `<img src="images/cover.jpg" alt="${esc(title)}"/>`, ' class="cover" epub:type="cover"')), "application/xhtml+xml", "cover");
    spine.push('<itemref idref="cover"/>');
  }

  const pictures = new Map<string, string>();
  const img = (ref: string) => {
    const file = media[ref];
    if (!file?.data.length) return null;
    let path = pictures.get(ref);
    if (!path) {
      path = `images/image-${pictures.size + 1}.${file.mime === "image/png" ? "png" : "jpg"}`;
      pictures.set(ref, path);
      add(path, file.data, file.mime, `img-${pictures.size}`);
    }
    return path;
  };
  chapters.forEach((chapter, i) => {
    const own = chapterName(i);
    const body = xhtml(parts.html(chapter, { name, img })).replace(/href="#([^"]+)"/g, (link, id) => {
      const file = fileOf.get(id);
      return !file || file === own ? link : `href="${file}#${id}"`;
    });
    const heading = chapter.find((b) => levelOf(b) > 0) as ParagraphBlock | undefined;
    add(own, strToU8(page(heading ? plain(heading.runs).trim() : title, parts.lang, parts.dir, body)), "application/xhtml+xml", `chapter-${i + 1}`);
    spine.push(`<itemref idref="chapter-${i + 1}"/>`);
  });

  const entries: Entry[] = headings.map((h, i) => {
    const id = anchorId(`toc-${i + 1}`);
    return { title: plain(h.runs).replace(/\s+/g, " ").trim(), level: levelOf(h), href: `${fileOf.get(id)}#${id}` };
  });
  // A book without headings still needs a way in.
  if (!entries.length) chapters.forEach((_, i) => entries.push({ title: chapters.length > 1 ? `Part ${i + 1}` : title, level: 1, href: chapterName(i) }));
  const toc = tree(entries);
  add("nav.xhtml", strToU8(page("Contents", "en", "ltr", `<nav epub:type="toc" id="toc"><h1>Contents</h1>${navList(toc)}</nav>`)), "application/xhtml+xml", "nav", ' properties="nav"');
  let order = 0;
  const depth = (nodes: Node[]): number => (nodes.length ? 1 + Math.max(...nodes.map((n) => depth(n.children))) : 0);
  const id = `urn:uuid:${info.id}`;
  add(
    "toc.ncx",
    strToU8(
      `<?xml version="1.0" encoding="UTF-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${id}"/><meta name="dtb:depth" content="${depth(toc)}"/></head>` +
        `<docTitle><text>${esc(title)}</text></docTitle><navMap>${ncxPoints(toc, () => ++order)}</navMap></ncx>\n`,
    ),
    "application/x-dtbncx+xml",
    "ncx",
  );

  const opf =
    `<?xml version="1.0" encoding="UTF-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="book-id" xml:lang="en">\n` +
    `<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="book-id">${id}</dc:identifier><dc:title>${esc(title)}</dc:title>` +
    `<dc:language>${esc(parts.lang)}</dc:language>${author ? `<dc:creator>${esc(author)}</dc:creator>` : ""}` +
    (model.properties?.subject?.trim() ? `<dc:description>${esc(model.properties.subject.trim())}</dc:description>` : "") +
    `<meta property="dcterms:modified">${info.modified.toISOString().replace(/\.\d+Z$/, "Z")}</meta>` +
    `${info.cover ? '<meta name="cover" content="cover-image"/>' : ""}</metadata>\n` +
    `<manifest>${manifest.join("")}</manifest>\n<spine toc="ncx"${parts.dir === "rtl" ? ' page-progression-direction="rtl"' : ""}>${spine.join("")}</spine>\n</package>\n`;

  const bytes = zipSync({
    // The format asks for this one first and unpacked, so a reader can tell the file type at a glance.
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8(
      '<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>\n',
    ),
    "OEBPS/content.opf": strToU8(opf),
    ...files,
  });
  return { bytes, chapters: chapters.length, title };
}
