/** Runs the privacy check: a report for every PDF, and a cleaned copy when there is something to clean. */
import { batchBaseNames } from "@/lib/batch";
import type { FileItem, ResultItem } from "@/lib/job";
import { pdfBlob } from "@/lib/processors";
import { formatPageList } from "@/lib/tool-options";
import { probeLock, unlockPdfBytes } from "@/lib/unlock";
import { checkPrivacy, type Finding, type PrivacyCheck } from "./check";
import { cleanCopy } from "./clean";
import { browserSurface } from "./draw";

const HEADINGS: Record<Finding["level"], string> = {
  leak: "FIX BEFORE SHARING",
  trace: "TRAVELS WITH THE FILE",
  seen: "ON THE PAGES FOR ANYONE TO READ",
};

const toClean = (check: PrivacyCheck) => check.findings.filter((f) => f.level !== "seen");

export function privacyReport(name: string, check: PrivacyCheck): string {
  const count = (level: Finding["level"]) => check.findings.filter((f) => f.level === level).length;
  const leaks = count("leak");
  const traces = count("trace");
  const verdict = leaks
    ? "Not safe to share yet. Something that looks hidden can still be read."
    : traces
      ? "Nothing on the pages is badly hidden, but extra details travel with the file."
      : "Nothing hidden was found.";
  const lines = [name, "", verdict, ""];
  for (const level of ["leak", "trace", "seen"] as const) {
    if (count(level) === 0) continue;
    lines.push(HEADINGS[level]);
    for (const f of check.findings) if (f.level === level) lines.push(`${f.title}:`, ...f.lines.map((l) => `  • ${l}`));
    lines.push("");
  }
  if (count("seen") > 0) lines.push("The cleaned copy keeps the words on your pages. To black some out, use Redact PDF.");
  lines.push("This check reads text, not pictures. Words inside a scan or a photo are for you to check.");
  return lines.join("\n");
}

export function cleanNote(check: PrivacyCheck, after: PrivacyCheck): string {
  const left = toClean(after);
  const pages = [...check.redraw.keys()];
  return [
    left.length > 0
      ? `Checked again: still inside are ${left.map((f) => f.title.toLowerCase()).join(", ")}.`
      : "Checked again: nothing hidden is left.",
    pages.length > 0
      ? `Page${pages.length === 1 ? "" : "s"} ${formatPageList(pages)} ${pages.length === 1 ? "is now a picture" : "are now pictures"}, so ${pages.length === 1 ? "its" : "their"} text cannot be selected.`
      : "",
    check.signed ? "The digital signature no longer counts in this copy." : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export async function processPrivacyCheck(files: FileItem[], onProgress: (ratio: number) => void): Promise<ResultItem[]> {
  const bases = batchBaseNames(files.map((f) => f.name));
  const results: ResultItem[] = [];
  for (const [i, item] of files.entries()) {
    const step = (r: number) => onProgress((i + r) / files.length);
    const original = new Uint8Array(await item.file.arrayBuffer());
    const lock = await probeLock(original);
    if (lock === "password") throw new Error(`${item.name} has a password. Unlock it first, then come back.`);
    const bytes = lock === "restricted" ? await unlockPdfBytes(original, "") : original;
    const check = await checkPrivacy(original, bytes, browserSurface, (r) => step(r * 0.45));
    const report = privacyReport(item.name, check);
    const text = new Blob([report], { type: "text/plain" });
    results.push({ id: crypto.randomUUID(), name: `${bases[i]}-privacy-report.txt`, size: text.size, blob: text, originalSize: 0, previewText: report });
    if (toClean(check).length > 0) {
      const cleaned = await cleanCopy(bytes, check.redraw, browserSurface, (r) => step(0.45 + r * 0.1));
      // The copy is only called clean if the same check says so.
      const after = await checkPrivacy(cleaned, cleaned, browserSurface, (r) => step(0.55 + r * 0.45));
      const blob = pdfBlob(cleaned);
      results.push({ id: crypto.randomUUID(), name: `${bases[i]}-safe-to-share.pdf`, size: blob.size, blob, originalSize: item.size, note: cleanNote(check, after) });
    }
    step(1);
  }
  return results;
}
