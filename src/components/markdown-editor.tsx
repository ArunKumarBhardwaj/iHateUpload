"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bold, CheckSquare, Code, Download, FileUp, Heading1, Heading2, Italic,
  Link2, List, ListOrdered, Printer, Quote, Strikethrough,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { takeHandoff } from "@/lib/handoff";
import { htmlDocument, renderMarkdown } from "@/lib/markdown-editor/markdown";
import { downloadBlob } from "@/lib/utils";

const formats = [
  ["Heading 1", Heading1, "# ", ""],
  ["Heading 2", Heading2, "## ", ""],
  ["Bold", Bold, "**", "**"],
  ["Italic", Italic, "*", "*"],
  ["Strikethrough", Strikethrough, "~~", "~~"],
  ["Inline code", Code, "`", "`"],
  ["Link", Link2, "[", "](https://example.com)"],
  ["Quote", Quote, "> ", ""],
  ["Bulleted list", List, "- ", ""],
  ["Numbered list", ListOrdered, "1. ", ""],
  ["Task list", CheckSquare, "- [ ] ", ""],
] as const;

export function MarkdownEditor() {
  const picker = useRef<HTMLInputElement>(null);
  const editor = useRef<HTMLTextAreaElement>(null);
  const preview = useRef<HTMLIFrameElement>(null);
  const [source, setSource] = useState("");
  const [name, setName] = useState("document");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const body = useMemo(() => {
    try {
      return renderMarkdown(source);
    } catch {
      return null;
    }
  }, [source]);

  useEffect(() => {
    const page = preview.current?.contentDocument;
    if (page?.body) page.body.innerHTML = body ?? "";
  }, [body]);

  async function open(file: File) {
    setError("");
    setBusy(true);
    try {
      const text = await file.text();
      setSource(text.replace(/\r\n?/g, "\n"));
      setName(file.name.replace(/\.[^.]+$/, "") || "document");
    } catch {
      setError("Could not read this file. Try pasting the Markdown instead.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const file = takeHandoff()?.files[0];
    if (file) queueMicrotask(() => void open(file));
  }, []);

  function format(prefix: string, suffix: string) {
    const field = editor.current!;
    let { selectionStart: start, selectionEnd: end } = field;
    if (!suffix) {
      start = source.slice(0, start).lastIndexOf("\n") + 1;
      if (end > start && source[end - 1] === "\n") end--;
      const newline = source.indexOf("\n", end);
      end = newline < 0 ? source.length : newline;
    }
    const selection = source.slice(start, end) || "text";
    const value = suffix
      ? prefix + selection + suffix
      : selection.split("\n").map((line) => prefix + line).join("\n");
    field.setRangeText(value, start, end);
    setSource(field.value);
    field.focus();
    field.setSelectionRange(start + prefix.length, start + value.length - suffix.length);
  }

  function download(text: string, extension: "html" | "md") {
    const type = extension === "html" ? "text/html" : "text/markdown";
    downloadBlob(new Blob([text], { type: type + ";charset=utf-8" }), name + "." + extension);
  }

  return (
    <fieldset disabled={busy} className="min-w-0 space-y-3 rounded-2xl border bg-card p-3 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => picker.current?.click()}>
          <FileUp /> {busy ? "Opening…" : "Open .md"}
        </Button>
        <input
          ref={picker}
          type="file"
          hidden
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void open(file);
            event.target.value = "";
          }}
        />
        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{name}.md</span>
        <Button variant="outline" disabled={!source} onClick={() => download(source, "md")}>
          <Download /> Markdown
        </Button>
        <Button variant="outline" disabled={!body} onClick={() => download(htmlDocument(body!), "html")}>
          <Download /> HTML
        </Button>
        <Button disabled={!body} onClick={() => preview.current?.contentWindow?.print()}>
          <Printer /> Print / Save PDF
        </Button>
      </div>
      <div className="flex flex-wrap gap-1 border-y py-2" role="group" aria-label="Formatting">
        {formats.map(([label, Icon, prefix, suffix]) => (
          <Button
            key={label}
            title={label}
            aria-label={label}
            variant="ghost"
            size="icon"
            onClick={() => format(prefix, suffix)}
          >
            <Icon />
          </Button>
        ))}
      </div>
      {(error || body === null) && (
        <p role="alert" className="text-sm text-destructive">
          {error || "Cannot render this Markdown. You can still download the source."}
        </p>
      )}
      <div className="grid gap-4 text-sm font-medium md:grid-cols-2">
        <label>
          Markdown
          <textarea
            ref={editor}
            className="mt-2 block h-[40vh] w-full resize-none rounded-xl border bg-background p-4 font-mono font-normal leading-relaxed focus:outline-primary md:h-[55vh]"
            placeholder="Type or paste Markdown here…"
            value={source}
            onChange={(event) => setSource(event.target.value)}
            spellCheck={false}
          />
        </label>
        <div>
          Live preview
          <iframe
            ref={preview}
            title="Live preview"
            className="mt-2 block h-[40vh] w-full rounded-xl border bg-white md:h-[55vh]"
            sandbox="allow-same-origin allow-modals allow-popups allow-popups-to-escape-sandbox"
            srcDoc={htmlDocument("")}
            onLoad={(event) => {
              const page = event.currentTarget.contentDocument;
              if (page?.body) page.body.innerHTML = body ?? "";
            }}
          />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        Images appear as descriptions. Raw HTML appears as text. Download your Markdown before leaving.
      </p>
    </fieldset>
  );
}
