/**
 * Technical SEO check of a running build, page by page from its sitemap (claude-seo's technical checklist).
 *
 *   bun run build && bun run start &   then   bun scripts/seo-audit.ts http://localhost:43127
 *
 * Pages are fetched from the given base; canonicals and sitemap entries are compared with the real origin.
 */
import { SITE_ORIGIN } from "@/lib/site";

const base = (process.argv[2] ?? "http://localhost:43127").replace(/\/$/, "");
const local = (url: string) => url.replace(SITE_ORIGIN, base);

type Finding = { page: string; issue: string };
const findings: Finding[] = [];
const flag = (page: string, issue: string) => findings.push({ page, issue });

const decode = (s: string) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const metas = (html: string, attr: string, name: string) =>
  [...html.matchAll(new RegExp(`<meta[^>]*${attr}="${name}"[^>]*>`, "g"))].map((m) => decode(/content="([^"]*)"/.exec(m[0])?.[1] ?? ""));

const robots = await fetch(`${base}/robots.txt`).then((r) => r.text());
if (!robots.includes(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`)) flag("/robots.txt", "does not name the sitemap");
if (/Disallow:\s*\/\s*$/m.test(robots)) flag("/robots.txt", "disallows everything");

const sitemap = await fetch(`${base}/sitemap.xml`).then((r) => r.text());
const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
if (new Set(pages).size !== pages.length) flag("/sitemap.xml", "lists a page twice");

const links = new Set<string>();
const words: number[] = [];
const types = new Map<string, number>();
const titles = new Map<string, string>();
const images = new Set<string>();

async function audit(page: string) {
  const res = await fetch(local(page), { redirect: "manual" });
  const path = page.replace(SITE_ORIGIN, "") || "/";
  if (res.status !== 200) return flag(path, `status ${res.status}`);
  const html = await res.text();
  if (html.length > 2_000_000) flag(path, `HTML is ${(html.length / 1e6).toFixed(1)} MB, over Googlebot's 2 MB`);

  const title = decode(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? "");
  if (!title) flag(path, "no title");
  else if (title.length > 70) flag(path, `title ${title.length} characters`);
  const other = titles.get(title);
  if (other) flag(path, `same title as ${other}`);
  titles.set(title, path);

  const description = metas(html, "name", "description");
  if (description.length !== 1) flag(path, `${description.length} meta descriptions`);
  else if (description[0].length > 160) flag(path, `description ${description[0].length} characters`);

  const canonical = [...html.matchAll(/<link rel="canonical" href="([^"]+)"/g)].map((m) => m[1]);
  if (canonical.length !== 1) flag(path, `${canonical.length} canonicals`);
  else if (canonical[0].replace(/\/$/, "") !== page.replace(/\/$/, "")) flag(path, `canonical points to ${canonical[0]}`);
  if (metas(html, "name", "robots").some((c) => /noindex/i.test(c))) flag(path, "noindex");

  const h1 = html.match(/<h1[\s>]/g)?.length ?? 0;
  if (h1 !== 1) flag(path, `${h1} h1 headings`);

  const og = metas(html, "property", "og:image");
  if (og.length === 0) flag(path, "no og:image");
  og.forEach((u) => images.add(u.split("?")[0]));
  if (metas(html, "property", "og:site_name").length !== 1) flag(path, "no og:site_name");

  for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      const data = JSON.parse(m[1]);
      for (const item of Array.isArray(data) ? data : [data]) types.set(item["@type"], (types.get(item["@type"]) ?? 0) + 1);
    } catch {
      flag(path, "JSON-LD does not parse");
    }
  }

  // Words a crawler sees without running JavaScript.
  const text = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ");
  words.push(text.split(/\s+/).filter((w) => /[a-z]/i.test(w)).length);

  for (const m of html.matchAll(/<a [^>]*href="([^"#?]+)/g)) if (m[1].startsWith("/")) links.add(m[1]);
}

for (let i = 0; i < pages.length; i += 8) await Promise.all(pages.slice(i, i + 8).map(audit));

const broken: string[] = [];
const inSitemap = new Set(pages.map((p) => p.replace(SITE_ORIGIN, "") || "/"));
const notListed: string[] = [];
const check = [...links];
for (let i = 0; i < check.length; i += 8) {
  await Promise.all(
    check.slice(i, i + 8).map(async (link) => {
      const r = await fetch(base + link, { redirect: "manual" });
      if (r.status >= 400) broken.push(`${link} ${r.status}`);
      else if (r.status === 200 && !inSitemap.has(link.replace(/\/$/, "") || "/") && !/\.\w+$/.test(link)) notListed.push(link);
    }),
  );
}
for (const b of broken) flag("internal link", b);
for (const image of images) {
  const r = await fetch(local(image));
  if (r.status !== 200 || !r.headers.get("content-type")?.startsWith("image/")) flag(image, `share image ${r.status}`);
}

words.sort((a, b) => a - b);
console.log(`${pages.length} pages, ${links.size} internal links, ${images.size} share images`);
console.log(`server-rendered words per page: min ${words[0]}, median ${words[words.length >> 1]}, max ${words[words.length - 1]}`);
console.log(`structured data: ${[...types].map(([t, n]) => `${t} ${n}`).join(", ")}`);
if (notListed.length) console.log(`linked pages missing from the sitemap: ${notListed.join(", ")}`);
console.log(findings.length ? `${findings.length} findings:` : "no findings");
for (const f of findings) console.log(`  ${f.page}: ${f.issue}`);
process.exit(findings.length ? 1 : 0);
