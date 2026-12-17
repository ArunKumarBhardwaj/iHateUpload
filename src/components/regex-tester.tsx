"use client";

import { Fragment, useEffect, useState } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { maxDetails, type RegexInput, type RegexResult } from "@/lib/regex-tester/regex";

const flags = {
  g: "Global", i: "Ignore case", m: "Multiline", s: "Dot matches newline", u: "Unicode", y: "Sticky",
};
const examples = {
  Email: String.raw`([\w.+-]+)@([\w.-]+\.\w+)`,
  Date: String.raw`(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})`,
  URL: String.raw`https?://[^\s]+`,
  Order: String.raw`#(\d+)`,
  Number: String.raw`\d+`,
};
const initial: RegexInput = {
  pattern: examples.Email,
  flags: "g",
  text: "To: maya@example.com, kai@example.org\nOrders: #1024 on 2026-04-27, #2048 on 2026-05-18\nTrack at https://example.org/orders",
  replacement: null,
};

export function RegexTester() {
  const [input, setInput] = useState(initial);
  const [result, setResult] = useState<RegexResult | null>(null);
  const [message, setMessage] = useState("");
  const { pattern, text, replacement } = input;
  const matches = result && "matches" in result ? result.matches : null;

  function update(change: Partial<RegexInput>) {
    setInput({ ...input, ...change });
    setMessage("");
    setResult(null);
  }

  useEffect(() => {
    let worker: Worker | undefined;
    let timer: number;
    function stop() {
      window.clearTimeout(timer);
      worker?.terminate();
    }
    function finish(value: RegexResult) {
      stop();
      setResult(value);
    }
    const failed = () => finish({ error: "Could not run the regex worker. Reload and try again." });
    timer = window.setTimeout(() => {
      try {
        worker = new Worker(new URL("../lib/regex-tester/regex.worker.ts", import.meta.url), { type: "module" });
        worker.onmessage = ({ data }: MessageEvent<RegexResult>) => finish(data);
        worker.onerror = failed;
        timer = window.setTimeout(() => finish({ error: "Stopped after 1.5 seconds. Simplify the pattern or shorten the text." }), 1500);
        worker.postMessage(input);
      } catch {
        failed();
      }
    }, 150);
    return stop;
  }, [input]);

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Copied to clipboard.");
    } catch {
      setMessage("Clipboard unavailable. Select and copy the text manually.");
    }
  }

  return (
    <div className="float space-y-5 rounded-[1.75rem] p-5 text-sm text-ink sm:p-8">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="regex-pattern" className="text-base font-semibold">Pattern</label>
        <select aria-label="Example patterns" value="" className="rounded-lg border border-input bg-card p-2"
          onChange={e => update({ pattern: e.target.value, flags: "g" })}>
          <option value="" disabled>Try a pattern</option>
          {Object.entries(examples).map(([name, value]) => <option key={name} value={value}>{name}</option>)}
        </select>
      </div>
      <div className="flex items-center gap-2 font-mono text-base">
        /<Input id="regex-pattern" spellCheck={false} autoCapitalize="off" className="h-11 md:text-base"
          placeholder="Enter a JavaScript regex" value={pattern} onChange={e => update({ pattern: e.target.value })} />
        /{input.flags}
        <Button variant="ghost" size="icon" aria-label="Copy pattern" disabled={!pattern} onClick={() => copy(pattern)}><Copy /></Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {Object.entries(flags).map(([flag, name]) => {
          const active = input.flags.includes(flag);
          return <Button key={flag} variant={active ? "default" : "outline"} aria-pressed={active}
            onClick={() => update({ flags: active ? input.flags.replace(flag, "") : input.flags + flag })}>
            <strong className="font-mono">{flag}</strong>{name}
          </Button>;
        })}
      </div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between">
            <label htmlFor="regex-text" className="text-base font-semibold">Test string</label>
            <Button variant="ghost" onClick={() => update({ text: "" })}>Clear</Button>
          </div>
          <textarea id="regex-text" spellCheck={false} autoCapitalize="off" value={text}
            onChange={e => update({ text: e.target.value })}
            className="min-h-36 w-full rounded-xl border border-input p-3 font-mono text-base sm:text-sm" />
          {matches && <>
            <h3 className="font-semibold">Highlighted text</h3>
            <pre className="max-h-72 overflow-auto rounded-xl bg-surface p-3 wrap-anywhere whitespace-pre-wrap">
              {matches.map(({ start, end }, i) => <Fragment key={start}>
                {text.slice(matches[i - 1]?.end ?? 0, start)}
                <mark className={i % 2 ? "bg-amber-200 text-black" : "bg-sky-200 text-black"}>{text.slice(start, end) || "│"}</mark>
              </Fragment>)}
              {text.slice(matches.at(-1)?.end ?? 0)}
            </pre>
          </>}
        </div>
        <div className="min-w-0 rounded-2xl bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 role="status" className="text-base font-semibold wrap-anywhere">
              {matches ? matches.length + (matches.length === 1 ? " match" : " matches") : result && "error" in result ? result.error : "Checking…"}
            </h2>
            {matches && matches.length > 0 && <Button variant="outline"
              onClick={() => copy(matches.map(m => text.slice(m.start, m.end)).join("\n"))}><Copy />Copy matches</Button>}
          </div>
          {matches && matches.length > maxDetails && <p>Showing the first {maxDetails} matches.</p>}
          <ol className="mt-2 max-h-96 divide-y divide-ink/10 overflow-auto">
            {matches?.slice(0, maxDetails).map(({ start, end, captures }, i) => (
              <li key={start} className="space-y-1 py-3 wrap-anywhere">
                <div className="flex justify-between text-xs text-muted-foreground"><span>Match {i + 1}</span><span>{start}–{end}</span></div>
                <code className="block font-semibold whitespace-pre-wrap">{text.slice(start, end) || "(empty match)"}</code>
                {captures.map(([name, value]) => <div key={name} className="font-mono whitespace-pre-wrap">
                  <span className="text-muted-foreground">{name}</span> {value === undefined ? "(unmatched)" : value || "(empty)"}
                </div>)}
              </li>
            ))}
          </ol>
        </div>
      </div>
      <label className="flex w-fit items-center gap-2 font-semibold">
        <input type="checkbox" checked={replacement !== null} onChange={e => update({ replacement: e.target.checked ? "" : null })} />
        Replace matches
      </label>
      {replacement !== null && <div className="space-y-3">
        <Input aria-label="Replacement" value={replacement} spellCheck={false} className="h-11 font-mono"
          onChange={e => update({ replacement: e.target.value })} placeholder="Leave empty to remove matches" />
        <p className="text-muted-foreground">Use $&amp; for the full match, $1 for a capture or $&lt;name&gt; for a named group.</p>
        {result && "output" in result && result.output !== null && <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Replacement preview</h3>
            <Button variant="outline" onClick={() => copy(result.output ?? "")}><Copy />Copy result</Button>
          </div>
          <pre className="max-h-72 overflow-auto rounded-xl bg-surface p-3 wrap-anywhere whitespace-pre-wrap">{result.output}</pre>
        </>}
      </div>}
      <p role="status" className="text-muted-foreground">{message || "Runs in this tab. Tests stop after 1.5 seconds or 5,000 matches."}</p>
    </div>
  );
}
