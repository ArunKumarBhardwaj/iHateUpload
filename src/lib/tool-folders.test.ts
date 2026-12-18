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

test("common tasks lead to direct tools from their folders", () => {
  const images = folders.find(f => f.id === "images")!.tools;
  expect(filterFolder(images, "photo to text")[0].id).toBe("image-to-text");
  expect(filterFolder(images, "screenshot to excel")[0].id).toBe("image-to-excel");
  expect(filterFolder([...TOOLS], "transparent signature")[0].id).toBe("signature-generator");
});
