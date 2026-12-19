import { expect, test } from "bun:test";

import { acceptsFile, betterToolFor, splitByAccept, toolsForFiles } from "./file-match";
import { TOOLS } from "./tools";

const pdf = { name: "Lease.PDF", type: "application/pdf" };
const photo = { name: "IMG_2041.jpg", type: "image/jpeg" };
const heic = { name: "IMG_2042.HEIC", type: "" };

test("accept rules match extensions, types, and wildcards", () => {
  expect(acceptsFile("application/pdf,.pdf", pdf)).toBe(true);
  expect(acceptsFile(".pdf", { name: "scan.pdf", type: "" })).toBe(true);
  expect(acceptsFile("image/*", photo)).toBe(true);
  expect(acceptsFile("image/png,.png", photo)).toBe(false);
});

test("one PDF leads with compress and never offers image tools", () => {
  const tools = toolsForFiles([pdf]).map((tool) => tool.id);
  expect(tools[0]).toBe("compress-pdf");
  expect(tools).toContain("sign-pdf");
  expect(tools).not.toContain("compress-image");
});

test("several PDFs lead with merge and drop single-file tools", () => {
  const tools = toolsForFiles([pdf, { ...pdf, name: "b.pdf" }]);
  expect(tools[0].id).toBe("merge-pdf");
  expect(tools.every((tool) => tool.multiple)).toBe(true);
});

test("a mixed selection of images leads to the batch tool", () => {
  expect(toolsForFiles([photo, heic])[0].id).toBe("batch-image-studio");
});

test("iPhone HEIC files without a MIME type still find HEIC tools", () => {
  expect(toolsForFiles([heic])[0].id).toBe("heic-to-jpg");
});

test("unknown formats still get general file tools", () => {
  const ids = toolsForFiles([{ name: "model.step", type: "" }]).map((t) => t.id);
  expect(ids).toEqual(["file-inspector", "create-zip", "encrypt-file", "file-checksum", "file-compare", "duplicate-files"]);
});

test("a video is offered compressing first, a song converting", () => {
  expect(toolsForFiles([{ name: "a.mov", type: "video/quicktime" }])[0].id).toBe("compress-video");
  expect(toolsForFiles([{ name: "voice.opus", type: "" }])[0].id).toBe("convert-audio");
});

test("a ZIP is offered to be opened before it is zipped again", () => {
  expect(toolsForFiles([{ name: "a.zip", type: "application/zip" }])[0].id).toBe("extract-zip");
});

test("Merge PDF keeps dropped pictures as pages; other PDF tools set them aside", () => {
  const merge = TOOLS.find((tool) => tool.id === "merge-pdf")!;
  const compress = TOOLS.find((tool) => tool.id === "compress-pdf")!;
  const shot = { name: "WhatsApp Image 2026-12-16 at 10.01.jpeg", type: "image/jpeg" };
  expect(splitByAccept(merge.accept, [pdf, shot, photo, heic]).skipped).toEqual([]);
  const { kept, skipped } = splitByAccept(compress.accept, [pdf, shot, photo]);
  expect(kept).toEqual([pdf]);
  expect(skipped).toEqual([shot, photo]);
  expect(betterToolFor(compress, skipped)?.id).toBe("image-to-pdf");
  expect(betterToolFor(compress, [])).toBeUndefined();
});

test("a PDF with a photo leads with Merge; photos alone do not", () => {
  expect(toolsForFiles([pdf, photo])[0].id).toBe("merge-pdf");
  const ids = toolsForFiles([photo, { ...photo, name: "IMG_2043.jpg" }]).map((tool) => tool.id);
  expect(ids.indexOf("image-to-pdf")).toBeLessThan(ids.indexOf("merge-pdf"));
});
