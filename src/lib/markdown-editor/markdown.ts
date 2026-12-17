import { Marked } from "marked";

function escapeHtml(text: string) {
  return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const markdown = new Marked({
  gfm: true,
  walkTokens(token) {
    // Marked treats text inside raw HTML blocks as already escaped.
    if (token.type === "text") token.escaped = false;
  },
  renderer: {
    html: ({ text }) => escapeHtml(text),
    image: ({ text }) => escapeHtml(text || "[Image]"),
    link({ href, tokens }) {
      const label = this.parser.parseInline(tokens);
      if (!/^https?:\/\//i.test(href) || !URL.canParse(href)) return label;
      const url = new URL(href);
      if (url.username || url.password) return label;
      return `<a href="${escapeHtml(url.href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    },
  },
});

export function renderMarkdown(source: string) {
  return markdown.parse(source, { async: false });
}

export function htmlDocument(body: string) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Markdown document</title>
<style>
body{max-width:48rem;margin:auto;padding:1rem;font:16px/1.6 system-ui,sans-serif;color:#222;overflow-wrap:anywhere}
body>:first-child{margin-top:0}
h1,h2,h3,h4,h5,h6{line-height:1.25}
a{color:#1666b0}
blockquote{margin-left:0;padding-left:1em;border-left:4px solid #ccc;color:#555}
pre,code{background:#f1f3f5;border-radius:5px;padding:.15em .3em}
pre{padding:1em;white-space:pre-wrap}
table{border-collapse:collapse}
td,th{border:1px solid #ccc;padding:.3em .7em}
th{background:#f1f3f5}
@media print{body{max-width:none;padding:0}tr,pre{break-inside:avoid}}
</style></head><body>${body}</body></html>`;
}
