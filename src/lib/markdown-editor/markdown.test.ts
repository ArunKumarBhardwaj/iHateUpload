import { expect, test } from "bun:test";
import { htmlDocument, renderMarkdown } from "./markdown";

test("renders GFM tables, task lists, strikethrough and fenced code", () => {
  const html = renderMarkdown([
    "# Notes", "", "| Task |", "| --- |", "| ~~Done~~ |", "",
    "- [x] Reviewed", "", "```html", "<script>example()</script>", "```",
  ].join("\n"));
  expect(html).toContain("<h1>Notes</h1>");
  expect(html).toContain("<table>");
  expect(html).toContain("<del>Done</del>");
  expect(html).toContain('checked="" disabled="" type="checkbox"');
  expect(html).toContain("&lt;script&gt;example()&lt;/script&gt;");
});

test("raw HTML and images cannot execute or fetch resources", () => {
  const html = renderMarkdown([
    '<script>alert(1)</script>',
    '<iframe src="https://example.org"></iframe>',
    '<style>@import "https://example.org";</style>',
    '<img src=x onerror=alert(1)>',
    '![Alt text](https://example.org/photo.png)',
    'Before <code><img src=x></code>',
  ].join("\n\n"));
  expect(html).not.toMatch(/<(script|iframe|style|img)\b/i);
  expect(html).toContain("Alt text");
  expect(html).not.toContain("photo.png");
  expect(htmlDocument(html)).toContain("default-src 'none'");
});

test("only absolute HTTP(S) links survive and they open without a referrer", () => {
  for (const href of [
    "javascript:alert(1)", "jAvAsCrIpT&#58;alert", "data:text/html,attack",
    "file:///tmp/example", "//example.org", "https://user@example.org", "/relative",
  ]) {
    expect(renderMarkdown(`[label](${href})`)).toBe("<p>label</p>\n");
  }
  const html = renderMarkdown("[site](https://example.org/?a=1&b=2)");
  expect(html).toContain('href="https://example.org/?a=1&amp;b=2"');
  expect(html).toContain('rel="noopener noreferrer"');
});
