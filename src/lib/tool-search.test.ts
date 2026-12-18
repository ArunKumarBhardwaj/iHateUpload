import { expect, test } from "bun:test";

import { AREAS, areaForHash } from "./tool-areas";
import { OLD_GROUP_IDS, TOOL_GROUPS } from "./tool-groups";
import { searchTools } from "./tool-search";
import { TOOLS } from "./tools";

const first = (query: string) => searchTools(query)[0]?.id;

test("a tool's own name always finds it first", () => {
  for (const tool of TOOLS) expect(first(tool.title), tool.title).toBe(tool.id);
});

test("direction matters: to and from PDF are different tools", () => {
  expect(first("pdf to jpg")).toBe("pdf-to-jpg");
  expect(first("word to pdf")).toBe("word-to-pdf");
  expect(first("docx to pdf")).toBe("word-to-pdf");
  expect(first("pdf to xlsx")).toBe("pdf-to-excel");
  expect(first("ebook to pdf")).toBe("epub-to-pdf");
});

test("other words for the same job work", () => {
  expect(first("bulk resize photos")).toBe("batch-image-studio");
  expect(first("batch rename images")).toBe("batch-image-studio");
  expect(first("cv builder")).toBe("resume-builder");
  expect(first("résumé")).toBe("resume-builder");
  expect(first("shrink pdf")).toBe("compress-pdf");
  expect(first("combine pdf")).toBe("merge-pdf");
  expect(first("iphone photo to jpg")).toBe("heic-to-jpg");
  expect(first("unzip")).toBe("extract-zip");
  expect(first("lock pdf")).toBe("protect-pdf");
  expect(first("fix broken pdf")).toBe("repair-pdf");
  expect(first("comp")).toMatch(/^compress|^compare/);
});

test("nonsense finds nothing", () => {
  expect(searchTools("qqzzx")).toEqual([]);
  expect(searchTools("  ")).toEqual([]);
});

test("every tool is in an area, and every old address still leads somewhere", () => {
  const shown = new Set(AREAS.flatMap((area) => area.sections.flatMap((s) => s.tools.map((t) => t.id))));
  expect(shown.size).toBe(TOOLS.length);
  for (const id of [...TOOL_GROUPS.map((g) => g.id), ...Object.keys(OLD_GROUP_IDS)]) expect(areaForHash(id)?.section, id).toBeDefined();
  expect(areaForHash("files")).toEqual({ area: "files", section: "files" });
  expect(areaForHash("nope")).toBeUndefined();
});
