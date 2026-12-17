import { expect, test } from "bun:test";
import { compareText, convertCase, decodeJwt, decodeText, encodeText, formatJson } from "./text-tools";

test("format and minify preserve duplicate keys, escapes and integer precision", () => {
  const raw = JSON.stringify({ message: 'a "b", [ ]: {}', empty: [] }).slice(0, -1) + ',"id":9007199254740993,"id":1e12}';
  expect(formatJson(formatJson(raw, "  "), "")).toBe(raw);
  expect(formatJson('[{}]', "\t")).toBe("[\n\t{}\n]");
  expect(() => formatJson("[1,]", "")).toThrow();
});

test("UTF-8 round trips with both alphabets and rejects binary or bad padding", () => {
  const sample = "\uFEFFनमस्ते 🌍".repeat(1000);
  for (const url of [true, false]) expect(decodeText(encodeText(sample, url))).toBe(sample);
  for (const bad of ["x", "ab=", "/w==", "%%"]) expect(() => decodeText(bad)).toThrow();
});

test("decode unsigned JWT objects without trusting the signature", () => {
  const header = encodeText('{"alg":"none"}', true);
  const payload = encodeText('{"sub":"例"}', true);
  expect(JSON.parse(decodeJwt(header + "." + payload + ".").payload)).toEqual({ sub: "例" });
  expect(() => decodeJwt(header + ".W10.")).toThrow();
  expect(() => decodeJwt("broken")).toThrow();
});

test("case conversion preserves punctuation in prose and splits acronyms in identifiers", () => {
  expect(convertCase("HTTPServerID", "snake_case")).toBe("http_server_id");
  expect(convertCase("café au lait", "camelCase")).toBe("caféAuLait");
  expect(convertCase("HELLO! how ARE you?", "Sentence case")).toBe("Hello! How are you?");
  expect(convertCase("DON'T STOP", "Title Case")).toBe("Don't Stop");
});

test("word and line diffs reconstruct both sides including whitespace", () => {
  for (const word of [false, true]) {
    const parts = compareText("a b\nc", "a  b\nd\n", word);
    expect(parts.filter(p => !p.added).map(p => p.value).join("")).toBe("a b\nc");
    expect(parts.filter(p => !p.removed).map(p => p.value).join("")).toBe("a  b\nd\n");
  }
});
