"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, FileUp, Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Choice } from "@/components/workbench/controls";
import { pdfName } from "@/lib/create-pdf/build";
import type { FlowResult } from "@/lib/doc-render/flow";
import { loadPdfJs } from "@/lib/pdfjs";
import {
  blankEntry, blankResume, buildResume, exampleResume, profile, readDraft, resumeBlocks, sections,
  type Entry, type Resume,
} from "@/lib/resume";
import { downloadBlob } from "@/lib/utils";

type Output = { source: Resume; pdf: FlowResult } | { source: Resume; error: string };

function Preview({ pdf }: { pdf: FlowResult }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);
  const current = Math.min(page, pdf.pageCount);
  useEffect(() => {
    let active = true;
    async function paint() {
      const { getDocument } = await loadPdfJs();
      if (!active) return;
      const task = getDocument({ data: pdf.bytes.slice() });
      try {
        const doc = await task.promise;
        const sheet = await doc.getPage(current);
        if (!active) return;
        const viewport = sheet.getViewport({ scale: 2 });
        const buffer = document.createElement("canvas");
        buffer.width = Math.ceil(viewport.width);
        buffer.height = Math.ceil(viewport.height);
        await sheet.render({ canvas: buffer, viewport }).promise;
        const target = canvas.current;
        if (!active || !target) return;
        target.width = buffer.width;
        target.height = buffer.height;
        target.getContext("2d")!.drawImage(buffer, 0, 0);
        setFailed(false);
      } finally {
        await task.destroy();
      }
    }
    paint().catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [current, pdf]);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <strong>PDF preview</strong>
        <div className="flex items-center gap-2 tabular-nums">
          <Button size="icon" variant="outline" aria-label="Previous page" disabled={current === 1} onClick={() => setPage(current - 1)}><ChevronLeft /></Button>
          {current} / {pdf.pageCount}
          <Button size="icon" variant="outline" aria-label="Next page" disabled={current === pdf.pageCount} onClick={() => setPage(current + 1)}><ChevronRight /></Button>
        </div>
      </div>
      {failed && <p role="alert">Preview unavailable. You can still download the PDF.</p>}
      <canvas ref={canvas} hidden={failed} aria-label="Resume PDF preview" className="mx-auto w-full bg-white shadow-lg lg:max-w-[max(17rem,calc(70vh-9rem))]" />
      {pdf.warnings.length > 0 && <p role="alert">{pdf.warnings.join(" ")}</p>}
    </>
  );
}

function Field({ label, value, onChange, hint, rows }: {
  label: string; value: string; onChange: (next: string) => void; hint?: string; rows?: number;
}) {
  const props = { value, placeholder: hint, onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(e.target.value) };
  return (
    <label className="block min-w-0 space-y-1 text-sm font-medium">
      <span>{label}</span>
      {rows ? <textarea {...props} rows={rows} className="block w-full resize-y rounded-lg border border-input bg-transparent px-3 py-2 text-base font-normal outline-ring md:text-sm" />
        : <Input {...props} className="h-10 font-normal" />}
    </label>
  );
}

export function ResumeBuilder() {
  const [data, setData] = useState(blankResume);
  const [output, setOutput] = useState<Output>();
  const [notice, setNotice] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const empty = resumeBlocks(data).length === 0;
  const pdf = output && "pdf" in output ? output.pdf : null;
  const ready = !empty && output?.source === data ? pdf : null;
  const filename = pdfName(data.name.trim() ? data.name + " - Resume" : "Resume");

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const pdf = await buildResume(empty ? { ...exampleResume, template: data.template, paper: data.paper } : data);
        if (active) setOutput({ source: data, pdf });
      } catch {
        if (active) setOutput({ source: data, error: "Unable to build the PDF. Save your draft and try again." });
      }
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [data, empty]);

  function update(changes: Partial<Resume>) {
    setNotice("");
    setData({ ...data, ...changes });
  }
  function field(key: keyof typeof profile, label: string, hint?: string, rows?: number) {
    return <Field label={label} value={data[key]} hint={hint} rows={rows} onChange={value => update({ [key]: value })} />;
  }
  function replace(next: Resume) {
    if (empty || window.confirm("Replace this resume? Any changes you haven’t saved will be lost.")) {
      setData(next);
      setOutput(undefined);
      setNotice("");
    }
  }
  async function saveYaml() {
    try {
      const { exportResumeYaml } = await import("@/lib/resume-yaml");
      setNotice("");
      downloadBlob(new Blob([exportResumeYaml(data)], { type: "application/yaml" }), "My_CV.yaml");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not export YAML. Save a JSON draft to keep your changes.");
    }
  }

  async function openDraft(file: File) {
    try {
      if (file.size > 2_000_000) throw new Error();
      const source = await file.text();
      if (/\.ya?ml$/i.test(file.name)) {
        const { importResumeYaml } = await import("@/lib/resume-yaml");
        replace(importResumeYaml(source));
      } else {
        replace(readDraft(source));
      }
    } catch {
      setNotice("Choose a Resume Builder JSON draft or a RenderCV YAML file under 2 MB. Your current resume is unchanged.");
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4 text-sm">
      <div id="resume-editor" className="flex scroll-mt-20 flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => replace({ ...exampleResume, template: data.template, paper: data.paper })}>Use example</Button>
        <Button variant="outline" onClick={() => picker.current?.click()}><FileUp /> Open draft or YAML</Button>
        <input ref={picker} hidden type="file" accept=".json,.yml,.yaml,application/json,application/yaml" onChange={event => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void openDraft(file);
        }} />
        <Button variant="outline" disabled={empty} onClick={() => downloadBlob(
          new Blob([JSON.stringify(data)], { type: "application/json" }), filename.replace(/\.pdf$/, ".json")
        )}><Save /> Save draft</Button>
        <Button variant="outline" disabled={!data.name.trim()} onClick={saveYaml}><Download /> Export YAML</Button>
        <Button variant="ghost" disabled={empty} onClick={() => replace(blankResume)}>Clear</Button>
        <a href="#resume-preview" className="underline lg:hidden">Preview PDF</a>
      </div>
      <p className="text-xs text-muted-foreground">Open a saved JSON draft or import RenderCV YAML. Review imported sections before exporting.</p>
      {notice && <p role="alert">{notice}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_1.05fr]">
        <section className="float min-w-0 space-y-5 rounded-3xl p-4 sm:p-6">
          <div className="flex flex-wrap gap-4">
            <Choice label="Template" value={data.template} items={[["Engineering", "Engineering"], ["Modern", "Modern"], ["Classic", "Classic"], ["Compact", "Compact"]]}
              disabled={false} onPick={template => update({ template })} />
            <Choice label="Paper" value={data.paper} items={[["a4", "A4"], ["letter", "Letter"]]}
              disabled={false} onPick={paper => update({ paper })} />
          </div>
          <div className="space-y-3 border-t pt-4">
            <h2 className="text-lg font-bold">Contact details</h2>
            {field("name", "Full name")}
            {field("role", "Professional title", "Product Designer")}
            <div className="grid gap-3 sm:grid-cols-2">
              {field("email", "Email")}
              {field("phone", "Phone")}
              {field("location", "City and country")}
              {field("website", "Portfolio", "https://example.com")}
              {field("github", "GitHub", "Username or URL")}
              {field("linkedin", "LinkedIn", "Username or URL")}
            </div>
            {field("summary", "Summary", "What do you do, and what impact have you made?", 3)}
          </div>
          {field("skills", "Skills", "One group per line, e.g. Languages: Python, SQL", 3)}
          {sections.map(key => {
            const entries = data[key];
            const setEntries = (items: Entry[]) => update({ [key]: items });
            const school = key === "Education";
            const project = key === "Projects" || key === "Open Source";
            const noun = school ? "education" : key === "Open Source" ? "contribution" : project ? "project" : "job";
            return (
              <section key={key} className="space-y-3 border-t pt-4">
                <h2 className="text-lg font-bold">{key}</h2>
                {entries.map((item, index) => {
                  function edit(value: Partial<Entry>) {
                    setEntries(entries.map((row, i) => i === index ? { ...row, ...value } : row));
                  }
                  return (
                    <fieldset key={index} className="min-w-0 space-y-3 rounded-xl bg-surface p-3">
                      <legend className="sr-only">{key} {index + 1}</legend>
                      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
                        <Field label={school ? "Degree" : project ? "Project name" : "Job title"} value={item.title} onChange={title => edit({ title })} />
                        <Button variant="ghost" size="icon-lg" aria-label={"Remove " + noun + " " + (index + 1)}
                          onClick={() => setEntries(entries.filter((_, i) => i !== index))}><Trash2 /></Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label={school ? "School" : project ? "Link" : "Company"} value={item.organization} onChange={organization => edit({ organization })} />
                        <Field label="Dates" hint="2023 – Present" value={item.dates} onChange={dates => edit({ dates })} />
                      </div>
                      {(!project || item.location) && <Field label="Location" value={item.location} onChange={location => edit({ location })} />}
                      {(project || item.summary) && <Field label="Description" value={item.summary} onChange={summary => edit({ summary })} />}
                      <Field label="Highlights" hint="One bullet per line" rows={3} value={item.details} onChange={details => edit({ details })} />
                    </fieldset>
                  );
                })}
                <Button variant="outline" onClick={() => setEntries([...entries, blankEntry])}><Plus /> Add {noun}</Button>
              </section>
            );
          })}
        </section>
        <aside id="resume-preview" className="min-w-0 scroll-mt-20 space-y-3 rounded-3xl bg-surface p-4 lg:sticky lg:top-20">
          {empty && <p>Example preview. Enter your details or choose Use example to start editing.</p>}
          {output && "error" in output ? <p role="alert">{output.error}</p> : pdf ? <Preview pdf={pdf} /> : <p>Preparing preview…</p>}
          <Button className="h-11 w-full" disabled={!ready} onClick={() => {
            if (ready) downloadBlob(new Blob([ready.bytes as BlobPart], { type: "application/pdf" }), filename);
          }}><Download /> {output?.source !== data ? "Updating PDF…" : "Download PDF"}</Button>
          <a href="#resume-editor" className="block underline lg:hidden">Back to editor</a>
          <p className="text-xs text-muted-foreground">Edits stay in this tab. Save a draft to keep an editable copy on your device.</p>
        </aside>
      </div>
    </div>
  );
}
