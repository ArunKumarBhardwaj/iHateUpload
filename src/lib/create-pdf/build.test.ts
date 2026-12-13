import { expect, test } from "bun:test";
import { PDFDocument } from "@cantoo/pdf-lib";

import { loadFont, pdfPages } from "../doc-render/testkit";
import { buildPdf, DEFAULT_SETUP, PAGE_BREAK, pdfName } from "./build";

test("headings, lists, tables and other scripts come out as real text", async () => {
  const html = `<h1>Leave request</h1><p>Dear <b>Ms Rao</b>, नमस्ते</p><ul><li>First</li><li>Second</li></ul><table><tbody><tr><td>Day</td><td>Monday</td></tr></tbody></table>`;
  const out = await buildPdf(html, "Leave", DEFAULT_SETUP, { loadFont });
  expect(out.pageCount).toBe(1);
  const [text] = await pdfPages(out.bytes);
  for (const word of ["Leave request", "Ms Rao", "First", "Monday"]) expect(text).toContain(word);
  expect(out.warnings).toEqual([]);
  expect((await PDFDocument.load(out.bytes)).getTitle()).toBe("Leave");
});

test("tables keep the lines seen on screen", async () => {
  const lines = async (html: string) => {
    const { getDocument, OPS } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const page = await (await getDocument({ data: (await buildPdf(html, "", DEFAULT_SETUP, { loadFont })).bytes.slice(), verbosity: 0 }).promise).getPage(1);
    return (await page.getOperatorList()).fnArray.filter((op) => op === OPS.constructPath).length;
  };
  expect(await lines("<table><tbody><tr><td>a</td><td>b</td></tr></tbody></table>")).toBeGreaterThan(await lines("<p>a b</p>"));
});

test("a page break starts a new page, whatever the browser did to the tag", async () => {
  for (const tag of [PAGE_BREAK, '<hr id="x" class="page-break" contenteditable="false" />']) {
    const out = await buildPdf(`<p>One</p>${tag}<p>Two</p>`, "", { ...DEFAULT_SETUP, pageNumbers: true }, { loadFont });
    const pages = await pdfPages(out.bytes);
    expect(pages).toHaveLength(2);
    expect(pages[1]).toContain("Two");
    expect(pages[1]).not.toContain("One");
  }
});

test("paper and direction are used", async () => {
  const out = await buildPdf("<p>Hi</p>", "", { ...DEFAULT_SETUP, paper: "letter", landscape: true }, { loadFont });
  expect((await PDFDocument.load(out.bytes)).getPage(0).getSize()).toEqual({ width: 792, height: 612 });
});

test("file names are safe and keep other scripts", () => {
  expect(pdfName("Rent: May/June")).toBe("Rent May June.pdf");
  expect(pdfName("  ")).toBe("document.pdf");
  expect(pdfName("किराया")).toBe("किराया.pdf");
});
