/**
 * Tells IndexNow (Bing, Yandex, Naver, Seznam, Yep) which pages are new or changed since the last
 * production deploy. Google does not take IndexNow; it reads the sitemap named in robots.txt.
 *
 *   bun scripts/indexnow.ts --dry             list what would be sent
 *   bun scripts/indexnow.ts --since <sha>     compare with that commit
 *   bun scripts/indexnow.ts --all             send every page (first run, or after a big change)
 *
 * In CI, without --since, the previous successful Production deployment is looked up on GitHub.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const value = (name: string) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};
const git = (...a: string[]) => execFileSync("git", a, { encoding: "utf8" }).trim();

type Pages = { pages: Record<string, string>; key?: string };

/** The pages a source tree would publish. Older trees have no fingerprints, only the sitemap. */
async function load(root: string): Promise<Pages> {
  try {
    const m = await import(join(root, "src/lib/seo/index-pages.ts"));
    return { pages: m.indexPages(), key: m.INDEXNOW_KEY };
  } catch {
    const m = await import(join(root, "src/app/sitemap.ts"));
    return { pages: Object.fromEntries(m.default().map((e: { url: string }) => [e.url, ""])) };
  }
}

/** The commit of the last Production deployment that went live before this one. */
async function previousDeploy(current: string): Promise<string | null> {
  const repo = process.env.GITHUB_REPOSITORY;
  const token = process.env.GITHUB_TOKEN;
  if (!repo || !token) return null;
  const api = (path: string) =>
    fetch(`https://api.github.com/repos/${repo}/${path}`, { headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json" } }).then((r) => {
      if (!r.ok) throw new Error(`GitHub ${path}: ${r.status}`);
      return r.json();
    });
  const deployments: { id: number; sha: string }[] = await api("deployments?environment=Production&per_page=50");
  for (const d of deployments) {
    if (d.sha === current) continue;
    const statuses: { state: string }[] = await api(`deployments/${d.id}/statuses?per_page=10`);
    if (statuses.some((s) => s.state === "success")) return d.sha;
  }
  return null;
}

const head = git("rev-parse", "HEAD");
const now = await load(resolve("."));
if (!now.key) throw new Error("No IndexNow key in src/lib/seo/index-pages.ts");

let before: Pages | null = null;
let since = flag("--all") ? null : (value("--since") ?? (await previousDeploy(head)));
if (since) {
  since = git("rev-parse", since);
  const dir = mkdtempSync(join(tmpdir(), "indexnow-"));
  try {
    git("worktree", "add", "--detach", dir, since);
    before = await load(dir);
  } finally {
    git("worktree", "remove", "--force", dir);
    rmSync(dir, { recursive: true, force: true });
  }
}

const urls = Object.entries(now.pages)
  .filter(([url, print]) => !before || !(url in before.pages) || (before.pages[url] !== "" && before.pages[url] !== print))
  .map(([url]) => url);
console.log(before ? `${urls.length} new or changed pages since ${since!.slice(0, 7)}` : `${urls.length} pages (all)`);
for (const url of urls) console.log(`  ${url}`);
if (urls.length === 0 || flag("--dry")) process.exit(0);

const origin = new URL(urls[0]);
// Any one engine shares submissions with the others. Bing's own endpoint is tried second because its
// error messages say more.
const ENDPOINTS = ["https://api.indexnow.org/indexnow", "https://www.bing.com/indexnow"];
let failed = false;
for (let i = 0; i < urls.length; i += 10000) {
  const body = JSON.stringify({
    host: origin.host,
    key: now.key,
    keyLocation: `${origin.origin}/${now.key}.txt`,
    urlList: urls.slice(i, i + 10000),
  });
  let accepted = false;
  for (const endpoint of ENDPOINTS) {
    const res = await fetch(endpoint, { method: "POST", headers: { "content-type": "application/json; charset=utf-8" }, body });
    const said = (await res.text()).slice(0, 500);
    console.log(`${endpoint} answered ${res.status} ${res.statusText}${said ? `: ${said}` : ""}`);
    // 200 and 202 are accepted; 403 means the key file could not be checked, 422 that a URL is off the key's host.
    if (res.status === 200 || res.status === 202) {
      accepted = true;
      break;
    }
  }
  failed ||= !accepted;
}
if (failed) process.exit(1);
