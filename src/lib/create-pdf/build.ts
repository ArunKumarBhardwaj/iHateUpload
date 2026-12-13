/** Turns what was written in the Create PDF editor into a PDF with real, selectable text. */
import { htmlToDoc } from "@/lib/doc-render/html-doc";
import { pageSpec, renderFlow, type FlowOptions, type FlowResult } from "@/lib/doc-render/flow";
import { MARGIN_PT, type DocFont, type DocMargin, type DocPaper } from "@/lib/doc-render/options";
import type { Block } from "@/lib/word-to-pdf/model";

export type PageSetup = {
  paper: DocPaper;
  landscape: boolean;
  margin: DocMargin;
  font: DocFont;
  /** points */
  fontSize: number;
  pageNumbers: boolean;
};

export const DEFAULT_SETUP: PageSetup = { paper: "a4", landscape: false, margin: "normal", font: "sans", fontSize: 12, pageNumbers: false };

/** How the editor marks a page break. */
export const PAGE_BREAK = '<hr class="page-break">';
const BREAK = /<hr\b[^>]*\bpage-break\b[^>]*>/i;

/** The parts of the sheet's look in globals.css (.pdf-writer) that HTML does not have by itself. */
const SHEET = "table{width:100%;border-collapse:collapse}td,th{border:1px solid #9aa0ab;padding:4px 7px}";

export async function buildPdf(html: string, title: string, setup: PageSetup, engine: Pick<FlowOptions, "loadFont" | "rasterise"> = {}): Promise<FlowResult> {
  const blocks: Block[] = [];
  for (const [index, part] of html.split(BREAK).entries()) {
    if (index) blocks.push({ kind: "pagebreak" });
    blocks.push(...(await htmlToDoc(part, { size: setup.fontSize, family: setup.font, css: SHEET })).blocks);
  }
  return renderFlow(blocks, pageSpec(setup.paper, setup.landscape, MARGIN_PT[setup.margin]), {
    ...engine,
    title,
    footer: setup.pageNumbers ? { pageNumbers: true } : undefined,
  });
}

/** A safe file name from the title, keeping letters of every script. */
export function pdfName(title: string): string {
  const clean = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+/, "").slice(0, 80).trim();
  return `${clean || "document"}.pdf`;
}

/**
 * The editor's markup with lists and tables out of the paragraphs browsers put them in. Reading it
 * again does that: HTML closes a paragraph where a list starts. Real blank lines hold a <br> and stay.
 */
export function tidyMarkup(html: string): string {
  const { body } = new DOMParser().parseFromString(`<!doctype html><body>${html}`, "text/html");
  for (const p of [...body.querySelectorAll("p")]) if (!p.childNodes.length) p.remove();
  return body.innerHTML;
}

const KEEP = new Set(["P", "DIV", "BR", "H1", "H2", "H3", "H4", "H5", "H6", "B", "STRONG", "I", "EM", "U", "S", "STRIKE", "DEL", "SUB", "SUP", "A", "UL", "OL", "LI", "BLOCKQUOTE", "PRE", "CODE", "HR", "TABLE", "THEAD", "TBODY", "TFOOT", "TR", "TD", "TH", "SPAN", "IMG"]);
const DROP = new Set(["SCRIPT", "STYLE", "META", "LINK", "TITLE", "IFRAME", "OBJECT", "EMBED", "SVG", "NOSCRIPT", "TEMPLATE"]);
const STYLES = ["font-weight", "font-style", "text-decoration", "text-decoration-line", "text-align"];

/**
 * Pasted markup down to its words and structure. Pictures from the web are left out: showing one would
 * ask another site for it, and nothing on this page may do that.
 */
export function cleanPaste(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const visit = (parent: Element) => {
    for (const el of [...parent.children]) {
      if (DROP.has(el.tagName.toUpperCase()) || (el.tagName === "IMG" && !/^data:image\/(png|jpeg|gif|webp);/i.test(el.getAttribute("src") ?? ""))) {
        el.remove();
        continue;
      }
      visit(el);
      if (!KEEP.has(el.tagName)) {
        el.replaceWith(...el.childNodes);
        continue;
      }
      const styles = (el.getAttribute("style") ?? "").split(";").filter((rule) => STYLES.includes(rule.split(":")[0].trim().toLowerCase()) && !/url\(/i.test(rule));
      const href = el.getAttribute("href") ?? "";
      for (const name of el.getAttributeNames()) {
        if (!["src", "width", "height", "colspan", "rowspan"].includes(name) || (name === "src" && el.tagName !== "IMG")) el.removeAttribute(name);
      }
      if (styles.length) el.setAttribute("style", styles.join(";"));
      if (el.tagName === "A" && /^(https?:|mailto:)/i.test(href)) el.setAttribute("href", href);
    }
  };
  visit(doc.body);
  return doc.body.innerHTML;
}
