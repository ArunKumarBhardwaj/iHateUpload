import { expect, test } from "bun:test";
import { parse } from "yaml";

import { jsonErrorAt } from "./json-where";
import { jsonToYaml, yamlToJson } from "./yaml-json";

test("YAML becomes JSON: anchors resolved, dates and versions stay text", () => {
  const yaml = [
    "# deploy settings",
    "defaults: &base",
    "  retries: 3",
    "  zone: eu-1",
    "prod:",
    "  <<: *base",
    "  zone: ap-south-1",
    "version: 1.10",
    "released: 2024-01-01",
    "on: push",
    "tags: [web, \"api\"]",
    "note: |",
    "  line one",
    "  line two",
  ].join("\n");
  const { json, documents } = yamlToJson(yaml);
  expect(documents).toBe(1);
  expect(JSON.parse(json)).toEqual({
    defaults: { retries: 3, zone: "eu-1" },
    prod: { retries: 3, zone: "ap-south-1" },
    version: 1.1,
    released: "2024-01-01",
    on: "push",
    tags: ["web", "api"],
    note: "line one\nline two\n",
  });
});

test("several documents become one list", () => {
  const { json, documents } = yamlToJson("kind: A\n---\nkind: B\n");
  expect(documents).toBe(2);
  expect(JSON.parse(json)).toEqual([{ kind: "A" }, { kind: "B" }]);
});

test("bad YAML says where", () => {
  expect(() => yamlToJson("a: [1, 2\nb: 3\n")).toThrow(/is not valid YAML at line 2, column 1/);
  expect(() => yamlToJson("# only a comment\n")).toThrow("is empty");
});

test("JSON becomes YAML that any reader turns back into the same JSON", () => {
  const value = { a: "yes", b: "on", n: "0123", d: "2024-01-01", e: "null", list: [1, 2.5, true, null], deep: { x: "Zoë: hi" }, empty: {} };
  const { yaml } = jsonToYaml(JSON.stringify(value));
  expect(parse(yaml, { version: "1.1" })).toEqual(value);
  expect(parse(yaml)).toEqual(value);
  expect(yaml).toContain('a: "yes"');
});

test("bad JSON says where", () => {
  expect(() => jsonToYaml('{\n  "a": 1,\n  "b": \n}')).toThrow("is not valid JSON at line 4, column 1");
});

test("a YAML bomb of nested aliases is refused, not expanded", () => {
  const bomb = ["a: &a [x, x, x, x, x, x, x, x, x, x]", ...Array.from({ length: 8 }, (_, i) => {
    const prev = String.fromCharCode(97 + i);
    const next = String.fromCharCode(98 + i);
    return `${next}: &${next} [${Array(10).fill(`*${prev}`).join(", ")}]`;
  })].join("\n");
  expect(() => yamlToJson(bomb)).toThrow();
});

test("the JSON error place agrees with the parser on every kind of mistake", () => {
  const good = ['{"a":[1,-2.5e3,true,false,null,"x\\u00e9\\n"]}', "\uFEFF[]", ' 42 ', '"plain"'];
  for (const text of good) expect([text, jsonErrorAt(text)]).toEqual([text, null]);
  const bad: [string, number, number][] = [
    ['{"a": 1,}', 1, 9],
    ["[1, 2", 1, 6],
    ["{'a': 1}", 1, 2],
    ['{"a": tru}', 1, 7],
    ['{"a": 01}', 1, 8],
    ['{"a": "x\\q"}', 1, 10],
    ['[1]\n[2]', 2, 1],
  ];
  for (const [text, line, column] of bad) {
    expect(() => JSON.parse(text)).toThrow();
    expect([text, jsonErrorAt(text)]).toEqual([text, { line, column }]);
  }
});
