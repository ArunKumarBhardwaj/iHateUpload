import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { Glob } from "bun";

// `bun run test` lists its files by hand, so a new test file that is not added there never runs.
test("every test file is in the test script", () => {
  const script: string = JSON.parse(readFileSync("package.json", "utf8")).scripts.test;
  const listed = new Set(script.split(/\s+/));
  const missing = [...new Glob("{src,internal}/**/*.test.ts").scanSync(".")].filter((f) => !listed.has(f));
  expect(missing).toEqual([]);
});
