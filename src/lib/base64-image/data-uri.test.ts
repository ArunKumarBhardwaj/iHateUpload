import { expect, test } from "bun:test";

import { dataUriOf, dataUriReport } from "./data-uri";

const PNG_1PX = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="),
  (c) => c.charCodeAt(0),
);

test("a picture becomes a data URI with its type, decodable back to the same bytes", async () => {
  const uri = await dataUriOf(new File([PNG_1PX], "dot.png", { type: "image/png" }));
  expect(uri.startsWith("data:image/png;base64,iVBORw0KGgo")).toBe(true);
  const back = Uint8Array.from(atob(uri.split(",")[1]), (c) => c.charCodeAt(0));
  expect(back).toEqual(PNG_1PX);
});

test("a file with no type gets one from its name", async () => {
  expect(await dataUriOf(new File(["<svg/>"], "logo.svg"))).toBe(`data:image/svg+xml;base64,${btoa("<svg/>")}`);
  expect((await dataUriOf(new File([PNG_1PX], "x.JPG"))).startsWith("data:image/jpeg;base64,")).toBe(true);
});

test("the report gives the URI, CSS and HTML ready to paste, and the size cost", () => {
  const report = dataUriReport("dot.png", 70, "data:image/png;base64,AAAA");
  expect(report).toContain("data:image/png;base64,AAAA");
  expect(report).toContain('background-image: url("data:image/png;base64,AAAA");');
  expect(report).toContain('<img src="data:image/png;base64,AAAA" alt="dot">');
  expect(report).toContain("70 B file, 26 characters");
});

test("decode image uses bytes over declared MIME and rejects active content", async () => {
  const { decodeImage } = await import("./decode");
  const data = btoa("\x89PNG\r\n\x1a\n\0\xff");
  const { blob, ext } = decodeImage("data:image/jpeg;base64," + data);
  expect(ext).toBe("png");
  expect(blob.type).toBe("image/png");
  expect(new Uint8Array(await blob.arrayBuffer()).at(-1)).toBe(255);
  expect(() => decodeImage(btoa("<svg></svg>"))).toThrow();
  expect(() => decodeImage("invalid!")).toThrow();
});
