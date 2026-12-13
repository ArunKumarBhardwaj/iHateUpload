import { expect, test } from "bun:test";

import { change, NONE, parseMyTools, withStar, withUse, type MyTools } from "./my-tools";
import { TOOLS } from "./tools";

function fakeStore(start: Record<string, string> = {}) {
  const data = new Map(Object.entries(start));
  return { data, store: () => ({ getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) }) };
}

test("a star goes on and off, and keeps its place in line", () => {
  const two = withStar(withStar(NONE, "merge-pdf"), "sign-pdf");
  expect(two.starred).toEqual(["merge-pdf", "sign-pdf"]);
  expect(withStar(two, "merge-pdf").starred).toEqual(["sign-pdf"]);
});

test("the tool just used comes first, once, and only the last eight stay", () => {
  let mine: MyTools = NONE;
  for (const tool of TOOLS.slice(0, 12)) mine = withUse(mine, tool.id);
  mine = withUse(mine, TOOLS[7].id);
  expect(mine.recent).toHaveLength(8);
  expect(mine.recent[0]).toBe(TOOLS[7].id);
  expect(new Set(mine.recent).size).toBe(8);
});

test("old or broken data never gets through", () => {
  expect(parseMyTools("{oops")).toEqual(NONE);
  expect(parseMyTools("null")).toEqual(NONE);
  expect(parseMyTools(JSON.stringify({ starred: ["merge-pdf", "gone-tool", 4, "merge-pdf"], recent: "x" }))).toEqual({ starred: ["merge-pdf"], recent: [] });
});

test("only tool names are stored, and nothing is left once it is cleared", () => {
  const { data, store } = fakeStore();
  change((mine) => withUse(withStar(mine, "merge-pdf"), "sign-pdf"), store);
  expect(JSON.parse(data.get("my-tools")!)).toEqual({ starred: ["merge-pdf"], recent: ["sign-pdf"] });
  change(() => NONE, store);
  expect(data.size).toBe(0);
});
