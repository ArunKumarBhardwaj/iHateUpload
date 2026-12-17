"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/lib/utils";
import { cases, compareText, convertCase, decodeJwt, decodeText, encodeText, formatJson } from "@/lib/text-tools";

const panel = "min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6";
const field = "mt-2 block min-h-56 w-full resize-y rounded-xl border bg-background p-3 font-mono text-sm leading-relaxed";
const row = "flex flex-wrap items-center gap-2";

function Output({ title, value, filename }: { title: string; value: string; filename: string }) {
  const [copied, setCopied] = useState<{ value: string; message: string }>();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied({ value, message: "Copied" });
    } catch {
      setCopied({ value, message: "Select the output to copy it manually." });
    }
  }
  return <div className="min-w-0">
    <div className={row}>
      <label className="mr-auto font-medium" htmlFor={filename}>{title}</label>
      <Button variant="outline" disabled={!value} onClick={copy}>Copy</Button>
      <Button variant="outline" disabled={!value} onClick={() => downloadBlob(new Blob([value], { type: filename.endsWith(".json") ? "application/json" : "text/plain" }), filename)}>Download</Button>
    </div>
    {copied?.value === value && <p role="status" className="mt-1 text-sm">{copied.message}</p>}
    <textarea id={filename} className={field} readOnly value={value} spellCheck={false} />
  </div>;
}

function TextEditor<T extends string>({ modes, transform, filename, label, example }: {
  modes: readonly T[];
  transform: (value: string, mode: T) => string;
  filename: string;
  label: string;
  example: string;
}) {
  const [text, setText] = useState("");
  const [mode, setMode] = useState(modes[0]);
  let output = "", error = "";
  if (text) {
    try {
      if (text.length > 500_000) throw Error("Use up to 500,000 characters at a time.");
      output = transform(text, mode);
    } catch (e) {
      error = e instanceof Error ? e.message : "Check your input.";
    }
  }
  return <section className={panel}>
    <div className={row}>
      {modes.map(option => <Button key={option} variant={mode === option ? "default" : "outline"}
        aria-pressed={mode === option} onClick={() => setMode(option)}>{option}</Button>)}
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="min-w-0">
        <div className={row}>
          <label className="mr-auto font-medium" htmlFor="source">{label}</label>
          {!text && <Button variant="outline" onClick={() => setText(example)}>Example</Button>}
          <Button variant="outline" disabled={!text} onClick={() => setText("")}>Clear</Button>
        </div>
        <textarea id="source" className={field} value={text} onChange={e => setText(e.target.value)}
          placeholder="Type or paste here…" autoCapitalize="off" spellCheck={false} />
      </div>
      <Output title="Result" value={output} filename={filename} />
    </div>
    {error && <p role="alert" className="break-words text-sm text-destructive">{error}</p>}
  </section>;
}

export function JsonFormatter() {
  return <TextEditor label="JSON" filename="result.json" modes={["2 spaces", "4 spaces", "Tabs", "Minify"]}
    example='{"project":"Orchard","counts":[2,4,8]}' transform={(text, mode) =>
      formatJson(text, mode === "Minify" ? "" : mode === "Tabs" ? "\t" : mode === "4 spaces" ? "    " : "  ")} />;
}

export function Base64Converter() {
  return <TextEditor label="UTF-8 text or Base64" filename="result.txt" modes={["Encode", "Encode URL-safe", "Decode"]}
    example="SGVsbG8h" transform={(text, mode) => mode === "Decode" ? decodeText(text) : encodeText(text, mode === "Encode URL-safe")} />;
}

export function CaseConverter() {
  return <TextEditor label="Text" filename="converted.txt" modes={cases} transform={convertCase} example="A quick brown fox jumps over the lazy dog." />;
}

export function JwtDecoder() {
  const [text, setText] = useState("");
  let decoded, error;
  if (text.trim()) {
    try {
      if (text.length > 100_000) throw Error("Use a token under 100,000 characters.");
      decoded = decodeJwt(text);
    } catch (e) {
      error = e instanceof Error ? e.message : "Check the token.";
    }
  }
  return <section className={panel}>
    <div className={row}>
      <label className="mr-auto font-medium" htmlFor="token">JSON Web Token</label>
      <Button variant="outline" disabled={!text} onClick={() => setText("")}>Clear</Button>
    </div>
    <textarea id="token" className={field + " min-h-28"} value={text} onChange={e => setText(e.target.value)}
      placeholder="header.payload.signature" autoComplete="off" autoCapitalize="off" spellCheck={false} />
    <p className="rounded-xl bg-muted p-3 text-sm">Signature unverified. This decoder only displays the header and claims. Anyone can change them.</p>
    {error && <p role="alert" className="text-destructive">{error}</p>}
    {decoded && <div className="grid gap-4 lg:grid-cols-2">
      <Output title="Header" value={decoded.header} filename="header.json" />
      <Output title="Payload" value={decoded.payload} filename="payload.json" />
    </div>}
  </section>;
}

export function DiffChecker() {
  const [before, setBefore] = useState("");
  const [after, setAfter] = useState("");
  const [words, setWords] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof compareText>>();
  const [error, setError] = useState("");
  function reset() {
    setResult(undefined);
    setError("");
  }
  function compare() {
    reset();
    try {
      if (before.length + after.length > 500_000) throw Error("Compare up to 500,000 characters in total.");
      setResult(compareText(before, after, words));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not compare these texts.");
    }
  }
  const added = result?.filter(p => p.added).reduce((sum, p) => sum + p.count, 0);
  const removed = result?.filter(p => p.removed).reduce((sum, p) => sum + p.count, 0);
  return <section className={panel}>
    <div className="grid gap-4 md:grid-cols-2">
      <label>Original<textarea className={field} spellCheck={false} value={before} onChange={e => { reset(); setBefore(e.target.value); }} /></label>
      <label>Revised<textarea className={field} spellCheck={false} value={after} onChange={e => { reset(); setAfter(e.target.value); }} /></label>
    </div>
    <div className={row}>
      {["Lines", "Words"].map((label, i) => <Button key={label} variant={words === !!i ? "default" : "outline"}
        aria-pressed={words === !!i} onClick={() => { reset(); setWords(i === 1); }}>{label}</Button>)}
      <Button variant="outline" onClick={() => { reset(); setBefore(""); setAfter(""); }}>Clear</Button>
      <Button className="ml-auto" disabled={!before && !after} onClick={compare}>Compare</Button>
    </div>
    {error && <p role="alert">{error}</p>}
    {result && <div>
      <p role="status" className="mb-2 font-medium">{before === after ? "Texts are identical" : words ? "Changes by word" : added + " added · " + removed + " removed"}</p>
      <pre className="max-h-96 overflow-auto rounded-xl border p-3 text-sm whitespace-pre-wrap break-all">{result.map((part, i) => {
        const value = words ? part.value : part.value.replace(/^(?=.|\n)/gm, part.added ? "+ " : part.removed ? "− " : "  ");
        if (part.added) return <ins key={i} className="bg-green-500/20">{value}</ins>;
        if (part.removed) return <del key={i} className="bg-red-500/20">{value}{!words && !value.endsWith("\n") && "\n"}</del>;
        return value;
      })}</pre>
    </div>}
  </section>;
}
