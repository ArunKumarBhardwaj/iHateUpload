/**
 * XML and JSON, both ways, in the convention most converters use: attributes become "@name" keys,
 * text beside attributes or child elements becomes "#text", and elements that repeat become a list.
 * Values stay text, because XML has no numbers: 007 stays "007".
 */
import { DOMParser, type Element, type Node } from "@xmldom/xmldom";

import { jsonErrorAt } from "./json-where";

type Json = string | null | Json[] | { [key: string]: Json };

const ELEMENT = 1;
const TEXT = 3;
const CDATA = 4;

function toValue(el: Element): Json {
  const out: Record<string, Json> = {};
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes.item(i)!;
    out[`@${a.name}`] = a.value;
  }
  const lists = new Set<string>();
  let text = "";
  for (let n: Node | null = el.firstChild; n; n = n.nextSibling) {
    if (n.nodeType === TEXT || n.nodeType === CDATA) text += n.nodeValue ?? "";
    if (n.nodeType !== ELEMENT) continue;
    const child = n as Element;
    const name = child.nodeName;
    const value = toValue(child);
    if (!(name in out)) out[name] = value;
    else if (lists.has(name)) (out[name] as Json[]).push(value);
    else {
      out[name] = [out[name], value];
      lists.add(name);
    }
  }
  // An element with only text is that text, spaces and all.
  if (Object.keys(out).length === 0) return text;
  // Beside attributes or child elements, the spaces around text are layout.
  if (text.trim()) out["#text"] = text.trim();
  return out;
}

/** XML text to pretty JSON with the root element as the one top-level key. */
export function xmlToJson(text: string): { json: string; root: string } {
  let doc;
  try {
    doc = new DOMParser({ onError: () => {} }).parseFromString(text.replace(/^\uFEFF/, ""), "text/xml");
  } catch (error) {
    const at = (error as { locator?: { lineNumber?: number; columnNumber?: number } }).locator;
    const why = error instanceof Error ? error.message.replace(/^\[xmldom [^\]]*\]\s*/, "").split("\n")[0].trim() : "";
    throw new Error(`is not valid XML${at?.lineNumber ? ` at line ${at.lineNumber}, column ${at.columnNumber}` : ""}${why ? `: ${why}` : ""}`);
  }
  const root = doc.documentElement;
  if (!root) throw new Error("has no XML element in it");
  return { json: `${JSON.stringify({ [root.nodeName]: toValue(root) }, null, 2)}\n`, root: root.nodeName };
}

const escapeText = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeAttr = (s: string) => escapeText(s).replace(/"/g, "&quot;");

/** A JSON key as an XML name: letters, digits, - _ . and :, not starting with a digit or punctuation. */
export function xmlName(key: string): string {
  const name = key.replace(/[^\p{L}\p{N}_.:-]/gu, "_");
  return /^[\p{L}_]/u.test(name) ? name : `_${name}`;
}

const scalar = (v: unknown) => (v === null || v === undefined ? "" : String(v));

function element(name: string, value: unknown, depth: number, renamed: Set<string>): string {
  const tag = xmlName(name);
  if (tag !== name) renamed.add(name);
  const pad = "  ".repeat(depth);
  if (Array.isArray(value)) return value.map((v) => element(name, v, depth, renamed)).join("");
  if (value === null || value === undefined || value === "") return `${pad}<${tag}/>\n`;
  if (typeof value !== "object") return `${pad}<${tag}>${escapeText(scalar(value))}</${tag}>\n`;
  const entries = Object.entries(value as Record<string, unknown>);
  const attrs = entries
    .filter(([k, v]) => k.startsWith("@") && k.length > 1 && (v === null || typeof v !== "object"))
    .map(([k, v]) => {
      const attr = xmlName(k.slice(1));
      if (attr !== k.slice(1)) renamed.add(k);
      return ` ${attr}="${escapeAttr(scalar(v))}"`;
    })
    .join("");
  const text = entries.find(([k]) => k === "#text")?.[1];
  const kids = entries.filter(([k, v]) => k !== "#text" && !(k.startsWith("@") && k.length > 1 && (v === null || typeof v !== "object")));
  if (kids.length === 0) {
    return text === undefined || text === null || text === ""
      ? `${pad}<${tag}${attrs}/>\n`
      : `${pad}<${tag}${attrs}>${escapeText(scalar(text))}</${tag}>\n`;
  }
  const inner = kids.map(([k, v]) => element(k, v, depth + 1, renamed)).join("");
  const own = text === undefined || text === null || text === "" ? "" : `${pad}  ${escapeText(scalar(text))}\n`;
  return `${pad}<${tag}${attrs}>\n${own}${inner}${pad}</${tag}>\n`;
}

/** JSON text to indented XML. One top-level key becomes the root; anything else goes inside <root>. */
export function jsonToXml(text: string): { xml: string; renamed: string[] } {
  let value: unknown;
  try {
    value = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    const at = jsonErrorAt(text);
    throw new Error(`is not valid JSON${at ? ` at line ${at.line}, column ${at.column}` : ""}`);
  }
  const renamed = new Set<string>();
  const single =
    value !== null && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 1
      ? Object.entries(value as Record<string, unknown>)[0]
      : null;
  const body =
    single && !Array.isArray(single[1]) && !single[0].startsWith("@") && single[0] !== "#text"
      ? element(single[0], single[1], 0, renamed)
      : Array.isArray(value)
        ? element("root", { item: value }, 0, renamed)
        : element("root", value, 0, renamed);
  return { xml: `<?xml version="1.0" encoding="UTF-8"?>\n${body}`, renamed: [...renamed] };
}
