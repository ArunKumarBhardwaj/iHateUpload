import { expect, test } from "bun:test";
import { filterFolder, folders } from "./tool-folders";
import { TOOLS } from "./tools";

test("every catalog tool is reachable and appears once per folder", () => {
  expect(new Set(folders.flatMap(folder => folder.tools))).toEqual(new Set(TOOLS));
  for (const { tools } of folders) {
    expect(tools.length).toBeGreaterThan(0);
    expect(new Set(tools).size).toBe(tools.length);
  }
});

test("folder filters respect aliases without pulling in other categories", () => {
  const images = folders.find(f => f.id === "images")!.tools;
  expect(filterFolder(images, "shrink").map(t => t.id)).toContain("compress-image");
  expect(filterFolder(images, "shrink").map(t => t.id)).not.toContain("compress-pdf");
  expect(filterFolder(images, "  ")).toEqual(images);
  expect(filterFolder(images, "xyzzzzz")).toHaveLength(0);
});
