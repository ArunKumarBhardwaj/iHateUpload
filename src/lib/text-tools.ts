import { diffLines, diffWordsWithSpace } from "diff";

// Validate first, then change only whitespace. Stringifying parsed JSON would
// round large integers, reorder numeric keys and discard duplicate keys.
export function formatJson(text: string, indent: string) {
  JSON.parse(text);
  let depth = 0;
  let previous = "";
  const newline = () => indent ? "\n" + indent.repeat(depth) : "";
  const tokens = /"(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+/g;
  let result = "";
  for (const [token] of text.matchAll(tokens)) {
    const closing = token === "}" || token === "]";
    const opened = previous === "{" || previous === "[";
    if (closing) depth--;
    if ((closing && !opened) || (!closing && opened) || previous === ",") result += newline();
    if (token === "{" || token === "[") depth++;
    if (depth > 256 || result.length > 8_000_000) throw Error("JSON is too deeply nested or too large to display.");
    result += token === ":" && indent ? ": " : token;
    previous = token;
  }
  return result;
}

export function encodeText(text: string, urlSafe = false) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  const base64 = btoa(binary);
  return urlSafe ? base64.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "") : base64;
}

export function decodeText(input: string) {
  const value = input.replace(/\s/g, "").replaceAll("-", "+").replaceAll("_", "/");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(value) || value.length % 4 === 1 || (value.includes("=") && value.length % 4)) {
    throw Error("Check the Base64 characters and padding.");
  }
  const bytes = Uint8Array.from(atob(value), c => c.charCodeAt(0));
  try {
    return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch {
    throw Error("The decoded bytes are not UTF-8 text.");
  }
}

export function decodeJwt(input: string) {
  const parts = input.trim().split(".");
  if (parts.length !== 3 || parts.some(part => !/^[\w-]*$/.test(part))) {
    throw Error("Paste a three-part JWT without the Bearer prefix.");
  }
  function object(part: string, name: string) {
    try {
      const raw = decodeText(part);
      const value = JSON.parse(raw);
      if (value && typeof value === "object" && !Array.isArray(value)) return formatJson(raw, "  ");
    } catch {
      // Never include token fragments in error messages.
    }
    throw Error("Invalid JWT " + name + ". Expected a Base64URL JSON object.");
  }
  return { header: object(parts[0], "header"), payload: object(parts[1], "payload") };
}

export const cases = ["UPPERCASE", "lowercase", "Title Case", "Sentence case", "camelCase", "PascalCase", "snake_case", "kebab-case"] as const;
export function convertCase(text: string, mode: typeof cases[number]) {
  const lower = text.toLowerCase();
  if (mode === "lowercase") return lower;
  if (mode === "UPPERCASE") return text.toUpperCase();
  if (mode === "Title Case") return lower.replace(/\p{L}[\p{L}\p{M}’']*/gu, word => word.replace(/^./u, c => c.toUpperCase()));
  if (mode === "Sentence case") {
    let start = true;
    return lower.replace(/[.!?。！？\n]|\p{L}/gu, char => {
      const next = start ? char.toUpperCase() : char;
      start = !/\p{L}/u.test(char);
      return next;
    });
  }
  const words = text.replace(/(\p{Ll}|\d)(\p{Lu})/gu, "$1 $2").replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
    .toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
  if (mode === "snake_case" || mode === "kebab-case") return words.join(mode === "snake_case" ? "_" : "-");
  return words.map((word, index) => mode === "camelCase" && !index ? word : word.replace(/^./u, c => c.toUpperCase())).join("");
}

export function compareText(before: string, after: string, byWord: boolean) {
  const options = { timeout: 200, maxEditLength: 2000 };
  const changes = byWord ? diffWordsWithSpace(before, after, options) : diffLines(before, after, options);
  if (!changes) throw Error("Too many changes. Compare smaller sections.");
  return changes;
}
