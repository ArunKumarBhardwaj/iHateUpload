"use client";

import { useEffect, useRef, useState } from "react";
import { FileSearch, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import { fileHash, inspectFile } from "@/lib/file-inspector/inspector";
import { takeHandoff } from "@/lib/handoff";
import { formatBytes } from "@/lib/utils";

export function FileInspector() {
  const picker = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();

  useEffect(() => {
    const pending = takeHandoff()?.files[0];
    if (pending) queueMicrotask(() => setFile(pending));
  }, []);

  return (
    <section className="min-w-0 rounded-2xl border bg-card p-4 sm:p-6">
      {file ? (
        <Report file={file} close={() => setFile(undefined)} />
      ) : (
        <div
          className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed bg-muted/30 p-8 text-center"
          onDragOver={event => event.preventDefault()}
          onDrop={event => {
            event.preventDefault();
            setFile(event.dataTransfer.files[0]);
          }}
        >
          <FileSearch className="size-9 text-signal-ink" />
          <Button size="lg" onClick={() => picker.current?.click()}>Choose file</Button>
          <input
            hidden
            type="file"
            ref={picker}
            onChange={event => setFile(event.target.files?.[0])}
          />
          <p className="text-sm text-muted-foreground">Or drop any file here. Inspect one at a time.</p>
        </div>
      )}
    </section>
  );
}

function Report({ file, close }: { file: File; close: () => void }) {
  const [result, setResult] = useState<Awaited<ReturnType<typeof inspectFile>>>();
  const [hash, setHash] = useState<string | number>(0);
  const [error, setError] = useState("");
  const [copyLabel, setCopyLabel] = useState("Copy hash");

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function read() {
      try {
        const info = await inspectFile(file);
        if (signal.aborted) return;
        setResult(info);
        const digest = await fileHash(file, signal, setHash);
        if (!signal.aborted) setHash(digest);
      } catch {
        if (!signal.aborted) setError("Could not finish reading the file. Choose it again to retry.");
      }
    }
    void read();
    return () => controller.abort();
  }, [file]);

  const fields = {
    "Detected format": result?.format?.name ?? (file.size ? "Unknown" : "Empty file"),
    "Detected MIME type": result?.format?.mime ?? "Unknown",
    "Reported MIME type": file.type || "Not provided",
    Size: file.size < 1024 ? formatBytes(file.size) : `${formatBytes(file.size)} (${file.size.toLocaleString()} bytes)`,
    "Last modified": new Date(file.lastModified).toLocaleString(),
    ...result?.details,
  };

  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="break-all text-base font-semibold">{file.name}</h2>
        <Button variant="outline" onClick={close}>Inspect another file</Button>
      </div>
      {error && <p role="alert" className="text-destructive">{error}</p>}
      {!result && !error && <p role="status">Reading file…</p>}
      {result && (
        <>
          {result.mismatch && (
            <p role="alert" className="flex gap-2 rounded-xl bg-destructive/10 p-3 text-destructive">
              <TriangleAlert className="size-5 shrink-0" />{result.mismatch}
            </p>
          )}
          <dl className="grid gap-4 rounded-xl bg-muted/40 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {Object.entries(fields).map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="mt-1 break-all font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {!error && (
            <div>
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-semibold">SHA-256</h3>
                {typeof hash === "string" && (
                  <Button variant="outline" size="sm" onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(hash);
                      setCopyLabel("Copied");
                    } catch {
                      setCopyLabel("Select and copy manually");
                    }
                  }}>{copyLabel}</Button>
                )}
              </div>
              {typeof hash === "string"
                ? <code className="break-all select-all">{hash}</code>
                : <p role="status">Calculating checksum… {hash}%</p>}
            </div>
          )}
          {result.hex && (
            <div>
              <h3 className="mb-2 font-semibold">Hex and ASCII · first {Math.min(file.size, 512)} bytes</h3>
              <pre className="max-h-72 overflow-auto rounded-xl border bg-background p-3 text-xs leading-5">{result.hex}</pre>
            </div>
          )}
        </>
      )}
    </div>
  );
}
