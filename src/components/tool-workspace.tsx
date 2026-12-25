"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, File as FileIcon, FileImage, FileText, Loader2, Lock, Film, X } from "lucide-react";
import JSZip from "jszip";

import { AskChat } from "@/components/workbench/ask-chat";
import { ScanStudio } from "@/components/workbench/scan-studio";
import { FileList } from "@/components/workbench/file-list";
import { PasteMarkdown } from "@/components/workbench/paste-markdown";
import {
  OptionsPanel,
  batchHint,
  optionsHint,
  optionsNeedCanvas,
} from "@/components/workbench/options-panel";
import { CsvPreview } from "@/components/workbench/csv-preview";
import { ExtractImagesGrid } from "@/components/workbench/extract-images-grid";
import { ImageEffectPreview, hasImagePreview } from "@/components/workbench/image-effect-preview";
import { MediaPreview } from "@/components/workbench/media-preview";
import { ImageRedactCanvas } from "@/components/workbench/image-redact-canvas";
import { ImageCropOverlay } from "@/components/workbench/image-crop-overlay";
import { SignCanvas } from "@/components/workbench/sign-canvas";
import { FillFormCanvas } from "@/components/workbench/fill-form-canvas";
import { PdfEditCanvas } from "@/components/workbench/pdf-edit-canvas";
import { ComparePreview } from "@/components/workbench/compare-preview";
import { MarkupCanvas } from "@/components/workbench/markup-canvas";
import { RedactOverlay } from "@/components/workbench/redact-overlay";
import { ResultPanel } from "@/components/workbench/result-panel";
import { PagePicker, SplitPreview } from "@/components/workbench/split-preview";
import { Stepper } from "@/components/workbench/stepper";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { continueToolsFor } from "@/lib/continue-map";
import { betterToolFor, splitByAccept } from "@/lib/file-match";
import { setHandoff, takeHandoff } from "@/lib/handoff";
import {
  createFileItems,
  idleJob,
  type FileItem,
  type JobState,
  type ResultItem,
} from "@/lib/job";
import {
  initialOptions,
  optionsReady,
  type ToolOptions,
} from "@/lib/tool-options";
import { ToolIcon } from "@/components/tool-icon";
import type { ToolDefinition } from "@/lib/tools";
import { shouldWarnLargeJob } from "@/lib/device-caps";
import { runTool } from "@/lib/run-tool";
import { isWorkflowTool } from "@/lib/workflow/catalog";
import { shareFragment } from "@/lib/workflow/share";
import { clampCanvasSize } from "@/lib/pdf-image";
import type { FileFacts } from "@/lib/preview";
import { TOOL_GROUPS } from "@/lib/tool-groups";
import { showsThumbnails, useFilePreviews } from "@/lib/use-previews";
import { change, withUse } from "@/lib/my-tools";
import { cn, downloadBlob, formatBytes } from "@/lib/utils";


function downloadLabel(results: ResultItem[]) {
  if (results.length !== 1) return `Download all (${results.length})`;
  const type = results[0].blob.type;
  if (type.includes("pdf")) return "Download PDF";
  if (type.includes("png")) return "Download PNG";
  if (type.includes("jpeg") || type.includes("jpg")) return "Download JPG";
  if (type.includes("webp")) return "Download WebP";
  if (type.includes("gif")) return "Download GIF";
  if (type.includes("epub")) return "Download EPUB";
  if (type.includes("zip")) return "Download zip";
  if (type.includes("wordprocessingml")) return "Download Word file";
  if (type.includes("presentationml")) return "Download PowerPoint file";
  if (type.includes("html")) return "Download HTML page";
  if (type.startsWith("video/")) return "Download video";
  if (type.startsWith("audio/")) return "Download audio";
  if (type.includes("text")) return "Download text";
  return "Download file";
}

/** Tools whose whole point is a smaller file, so a saving is worth showing. */
const SHRINK_TOOLS = new Set<string>(
  TOOL_GROUPS.find((group) => group.id === "compress")?.tools ?? [],
);

/** What to say while a tool that joins things has fewer than two. */
function pairHint(tool: ToolDefinition) {
  if (tool.id === "merge-pdf") return "Add at least two files to merge: PDFs, photos or scans.";
  if (tool.id === "merge-video") return "Add at least two videos to merge.";
  if (tool.id === "join-audio") return "Add at least two sounds.";
  if (tool.kind === "image") return "Add at least two pictures.";
  return "Add at least two PDFs to mix.";
}

function subtitleHint(files: readonly { name: string }[]) {
  const subs = files.filter((f) => /\.(srt|vtt)$/i.test(f.name)).length;
  const videos = files.length - subs;
  if (subs === 1 && videos === 1) return null;
  if (subs > 1 || videos > 1) return "Keep one video and one subtitle file.";
  return subs === 0 ? "Add the SRT or VTT subtitle file too." : "Add the video too.";
}

function dropLabel(tool: ToolDefinition) {
  if (tool.id === "extract-zip") return "ZIP files";
  if (tool.id === "extract-rar") return "RAR, 7z or TAR files";
  if (tool.id === "merge-pdf") return "PDFs or pictures";
  if (tool.accept === "image/gif,.gif") return "GIFs";
  if (tool.id === "audio-to-video") return "a sound and a picture";
  if (tool.id === "add-audio-to-video") return "a video and a song";
  if (tool.id === "add-subtitles-to-video") return "a video and its subtitles";
  if (tool.id === "decrypt-file") return ".enc files";
  if (tool.kind === "file") return "files";
  if (tool.kind === "media") return tool.accept.startsWith("audio") ? "sounds or videos" : tool.multiple ? "videos" : "a video";
  if (tool.id === "text-to-pdf") return "text files";
  if (tool.accept.includes("docx")) return "Word files";
  if (tool.id === "epub-to-pdf") return "EPUB books";
  if (tool.accept.includes("xlsx") || tool.accept.includes(".xls")) {
    return "spreadsheets";
  }
  if (tool.accept.includes("pptx")) return "PowerPoint files";
  if (tool.accept.includes(".md")) return "Markdown files";
  if (tool.accept.includes(".csv")) return "CSV files";
  if (tool.accept.includes(".html")) return "HTML files";
  if (tool.id === "scan-to-pdf") return "photos";
  return tool.kind === "pdf" ? "PDFs" : "images";
}

function jobAnnouncement(job: JobState): string {
  switch (job.status) {
    case "processing":
      return `Working locally, ${job.progress} percent.`;
    case "done":
      return job.results.some((result) => result.previewText)
        ? "The text is ready."
        : job.results.length === 1
          ? "1 file is ready to download."
          : `${job.results.length} files are ready to download.`;
    case "error":
      return job.message;
    default:
      return "";
  }
}

function TurnedAwayNotice({
  tool,
  files,
  onDismiss,
  onSend,
}: {
  tool: ToolDefinition;
  files: File[];
  onDismiss: () => void;
  onSend: (next: ToolDefinition) => void;
}) {
  const next = betterToolFor(tool, files);
  const count = files.length;
  const what = count === 1 ? `"${files[0].name}" was` : `${count} files were`;
  return (
    <div
      role="status"
      className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-950 ring-1 ring-amber-200"
    >
      <p className="min-w-0 flex-1">
        {what} left out: {tool.title} only takes {dropLabel(tool)}.
        {next ? ` ${next.title} can use ${count === 1 ? "it" : "them"}.` : null}
      </p>
      {next ? (
        <Button type="button" size="sm" onClick={() => onSend(next)}>
          Open in {next.title}
        </Button>
      ) : null}
      <button
        type="button"
        aria-label="Dismiss"
        onClick={onDismiss}
        className="inline-flex size-8 items-center justify-center rounded-full text-amber-950/70 hover:bg-amber-950/[0.06]"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}

async function downloadAllResults(results: ResultItem[]) {
  const zip = new JSZip();
  for (const result of results) {
    zip.file(result.name, result.blob);
  }
  const blob = await zip.generateAsync({ type: "blob" });
  downloadBlob(blob, "ihateupload-results.zip");
}

/** Stable identity so the preview hook does not restart on every render. */
const NO_FILES: FileItem[] = [];

function pdfPageCount(facts: FileFacts | null | undefined) {
  return facts?.kind === "pdf" ? facts.pages : 0;
}

export function ToolWorkspace({
  tool,
  preset,
}: {
  tool: ToolDefinition;
  /** Landing pages start the tool with options already chosen. */
  preset?: ToolOptions;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [job, setJob] = useState<JobState>(idleJob);
  const [dragging, setDragging] = useState(false);
  const [options, setOptions] = useState<ToolOptions>(
    () => preset ?? initialOptions(tool.ui),
  );
  const [confirmPassword, setConfirmPassword] = useState("");
  /** Files this tool cannot open: dropping skips the picker's own filter. */
  const [turnedAway, setTurnedAway] = useState<File[]>([]);

  /** Keeps what the tool accepts and remembers the rest for the notice. */
  const usable = useCallback(
    (list: FileList | File[]) => {
      const { kept, skipped } = splitByAccept(tool.accept, Array.from(list));
      setTurnedAway(skipped);
      return createFileItems(kept);
    },
    [tool.accept],
  );

  const files = job.status === "idle" ? NO_FILES : job.files;
  const studio = options.kind === "photo-editor" || options.kind === "screenshot-studio";
  const thumbnails = showsThumbnails(tool) && (!studio || files.length > 1);
  const previews = useFilePreviews(thumbnails ? files : NO_FILES, tool.kind);

  const pagedFile =
    options.kind === "organize" ||
    options.kind === "extract" ||
    options.kind === "split" ||
    options.kind === "sign" ||
    options.kind === "markup" ||
    options.kind === "fill-form" ||
    options.kind === "edit" ||
    options.kind === "crop" ||
    options.kind === "redact" ||
    options.kind === "insert-blank" ||
    options.kind === "ocr" ||
    options.kind === "delete-pages"
      ? files[0]
      : undefined;
  const pagedFacts = pagedFile ? previews.get(pagedFile.id)?.facts : undefined;
  const pageCount = pagedFacts?.kind === "pdf" ? pagedFacts.pages : 0;

  const setFiles = useCallback((next: FileItem[]) => {
    if (!next.length) {
      setOptions(current => current.kind === "photo-editor" || current.kind === "screenshot-studio"
        ? { ...current, layers: [] } : current);
    }
    setJob(next.length === 0 ? idleJob() : { status: "ready", files: next });
  }, []);

  /** PDF to Excel: fetch its code and start pdf.js while the person is still choosing options. */
  useEffect(() => {
    if (tool.id !== "pdf-to-excel") return;
    void import("@/lib/pdf-to-excel/process").then((m) => m.warmUp());
  }, [tool.id]);

  /**
   * The handoff is a one-shot module value the previous tool left behind. It
   * only exists on the client, so reading it in a state initialiser would
   * render files the server never sent and break hydration.
   */
  useEffect(() => {
    const handoff = takeHandoff();
    if (!handoff) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- see above
    const items = usable(handoff.files);
    if (items.length === 0) return;
    setFiles(tool.multiple ? items : items.slice(0, 1));
  }, [tool.multiple, setFiles, usable]);

  /**
   * A new document resets the page order to its natural sequence. Adjusting
   * during render rather than in an effect means the grid never paints one
   * frame of the previous document's order.
   */
  const pageKey = `${pagedFile?.id ?? ""}:${pageCount}`;
  const [orderedKey, setOrderedKey] = useState(pageKey);
  if (options.kind === "organize" && orderedKey !== pageKey) {
    setOrderedKey(pageKey);
    setOptions({
      kind: "organize",
      entries: Array.from({ length: pageCount }, (_, index) => ({
        id: `p${index}`,
        src: index,
        turn: 0 as const,
      })),
    });
  }
  if (options.kind === "extract" && orderedKey !== pageKey) {
    setOrderedKey(pageKey);
    setOptions({
      kind: "extract",
      range: "",
      pageCount,
      separate: options.separate ?? false,
    });
  }
  if (options.kind === "delete-pages" && orderedKey !== pageKey) {
    setOrderedKey(pageKey);
    setOptions({ kind: "delete-pages", range: "", pageCount });
  }
  const pictureKey = options.kind === "image-redact" ? (files[0]?.id ?? "") : "";
  const [redactedKey, setRedactedKey] = useState(pictureKey);
  if (options.kind === "image-redact" && redactedKey !== pictureKey) {
    // Boxes belong to one picture; a new one starts clean.
    setRedactedKey(pictureKey);
    setOptions({ ...options, boxes: [] });
  }
  const editFileId =
    options.kind === "edit" || options.kind === "sign" || options.kind === "markup" ? (pagedFile?.id ?? "") : "";
  const [editKey, setEditKey] = useState(editFileId);
  if (options.kind === "edit" && editKey !== editFileId) {
    setEditKey(editFileId);
    setOptions({ kind: "edit", marks: [] });
  }
  if (options.kind === "sign" && editKey !== editFileId) {
    setEditKey(editFileId);
    setOptions({ kind: "sign", placements: [] });
  }
  if (options.kind === "markup" && editKey !== editFileId) {
    setEditKey(editFileId);
    setOptions({ ...options, marks: [] });
  }

  const addFiles = useCallback(
    (list: FileList | null, mode: "replace" | "append") => {
      if (!list || list.length === 0) return;
      const picked = usable(list);
      // Nothing usable: keep what is already here rather than clearing it.
      if (picked.length === 0) return;
      if (!tool.multiple) {
        setFiles(picked.slice(0, 1));
        return;
      }
      setFiles(mode === "append" ? [...files, ...picked] : picked);
    },
    [files, setFiles, tool.multiple, usable],
  );

  const busy = job.status === "processing";
  const settled = job.status === "ready" || job.status === "error";
  const locked = busy || job.status === "done";

  /**
   * Once files arrive the hero has done its job: bring the workbench up under
   * the header so the settings and the action button are on screen together.
   */
  const cardRef = useRef<HTMLDivElement>(null);
  const hasFiles = job.status !== "idle";
  useEffect(() => {
    const card = cardRef.current;
    if (!hasFiles || !card || card.getBoundingClientRect().top < 120) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    card.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" });
  }, [hasFiles]);
  const reorderable = tool.ordered && tool.multiple;
  const needsPair =
    tool.id === "merge-pdf" ||
    tool.id === "compare-pdfs" ||
    tool.id === "alternate-mix" ||
    tool.id === "join-images" ||
    tool.id === "join-audio" ||
    tool.id === "merge-video" ||
    tool.id === "make-gif";
  // A subtitle file sits beside the video; the player shows the video.
  const playable = files.find((f) => !/\.(srt|vtt)$/i.test(f.name));
  const fileCountHint =
    tool.id === "merge-excel" && files.length < 2
      ? "Add at least two spreadsheets."
      : tool.id === "merge-csv" && files.length < 2
        ? "Add at least two CSV files."
      : tool.id === "add-audio-to-video" && files.length !== 2
        ? files.length < 2 ? "Add a video and a song or other sound." : "Keep one video and one sound."
      : tool.id === "add-subtitles-to-video" && subtitleHint(files)
        ? subtitleHint(files)
      : tool.id === "file-compare" && files.length !== 2
        ? files.length < 2 ? "Add a second file to compare." : "Remove files until only two remain."
        : tool.id === "duplicate-files" && files.length < 2
          ? "Add at least two files to find duplicates."
          : null;
  const enoughFiles = !fileCountHint && (!needsPair || files.length >= 2);
  const canProcess =
    settled && enoughFiles && optionsReady(options, confirmPassword);

  const process = useCallback(async () => {
    if (job.status !== "ready" && job.status !== "error") return;
    const current = job.files;
    if (needsPair && current.length < 2) {
      setJob({
        status: "error",
        message: tool.id === "compare-pdfs" ? "Add two PDFs to compare." : pairHint(tool),
        files: current,
      });
      return;
    }
    setJob({ status: "processing", files: current, progress: 0 });
    try {
      const results = await runTool(
        tool.id,
        current,
        (ratio) => {
          setJob({
            status: "processing",
            files: current,
            progress: Math.round(ratio * 100),
          });
        },
        options,
      );
      setJob({ status: "done", files: current, results });
      change((mine) => withUse(mine, tool.id));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Something went wrong while processing.";
      setJob({ status: "error", message, files: current });
    }
  }, [job, tool, options, needsPair]);

  const reset = () => {
    setJob(idleJob());
    setTurnedAway([]);
    setOptions(preset ?? initialOptions(tool.ui));
    setConfirmPassword("");
    if (inputRef.current) inputRef.current.value = "";
  };

  const continueWith = (next: ToolDefinition) => {
    if (job.status !== "done") return;
    const handoffFiles = job.results.map(
      (result) =>
        new File([result.blob], result.name, {
          type: result.blob.type || "application/octet-stream",
        }),
    );
    setHandoff({ files: handoffFiles, from: tool.id });
    router.push(`/tools/${next.slug}`);
  };

  const moveFile = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= files.length) return;
    const next = [...files];
    [next[index], next[target]] = [next[target], next[index]];
    setFiles(next);
  };

  const optionsInCanvas = optionsNeedCanvas(options);
  /** Split and Extract show the pages beside their settings, as iLovePDF does. */
  const pagePreview =
    (options.kind === "split" || options.kind === "extract" || options.kind === "delete-pages") &&
    Boolean(pagedFile);

  /** The tool shows the page, picture or clip itself, large enough to work on. */
  const ownPreview =
    studio || optionsInCanvas || pagePreview || options.kind === "markup" || options.kind === "image-redact" || tool.kind === "media";

  const totalBytes = files.reduce((sum, file) => sum + file.size, 0);
  const largeJob = shouldWarnLargeJob(totalBytes, pageCount);

  const overlayFile =
    (options.kind === "sign" ||
      options.kind === "markup" ||
      options.kind === "fill-form" ||
      options.kind === "edit" ||
      options.kind === "redact") &&
    pagedFile
      ? pagedFile.file
      : undefined;

  const optionsPanel = (
    <OptionsPanel
      options={options}
      onOptions={setOptions}
      confirmPassword={confirmPassword}
      onConfirmPassword={setConfirmPassword}
      pageCount={pageCount}
      firstPage={files[0] ? previews.get(files[0].id)?.thumbnail : undefined}
      files={files}
      filePages={files.map((file) => pdfPageCount(previews.get(file.id)?.facts))}
      disabled={locked}
      onAddFiles={(next) => {
        const items = usable(next);
        if (items.length === 0) return;
        setFiles(tool.multiple ? [...files, ...items] : items.slice(0, 1));
      }}
    />
  );

  const SourceIcon =
    tool.kind === "pdf" ? FileText : tool.kind === "file" ? FileIcon : tool.kind === "media" ? Film : FileImage;
  /** Files are in and not yet done: the card becomes a canvas and a sidebar. */
  const panes = (settled || busy) && options.kind !== "ask";

  const actionBar = (fill: boolean) => (
    <ActionBar
      tool={tool}
      job={job}
      busy={busy}
      canProcess={canProcess}
      options={options}
      onReset={reset}
      onProcess={process}
      fill={fill}
    />
  );

  return (
    <div className="w-full">
      <div
        ref={cardRef}
        className={cn(
          // No `overflow-hidden` here: it would stop the action bar sticking.
          "relative scroll-mt-20 rounded-3xl p-5 transition-[transform,box-shadow] duration-300 ease-out sm:p-8",
          // Waiting for a file it is the home page banner again; the work itself happens on white.
          job.status === "idle" ? "bg-banner" : "float",
          panes && "lg:border-0 lg:bg-transparent lg:p-0",
          dragging && "scale-[1.01] ring-4 ring-signal/35",
        )}
        data-panes={panes || undefined}
        onDragEnter={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (locked) return;
          addFiles(e.dataTransfer.files, settled ? "append" : "replace");
        }}
      >
        {/* The sidebar title says what comes next, so the canvas drops the steps. */}
        {job.status === "idle" ? null : (
          <div className={cn("mb-5", panes && "lg:hidden")}>
            <Stepper job={job} options={options} />
          </div>
        )}
        <p className="sr-only" aria-live="polite" aria-atomic="true">
          {jobAnnouncement(job)}
        </p>
        {turnedAway.length > 0 ? (
          <TurnedAwayNotice
            tool={tool}
            files={turnedAway}
            onDismiss={() => setTurnedAway([])}
            onSend={(next) => {
              setHandoff({ files: turnedAway, from: tool.id });
              router.push(`/tools/${next.slug}`);
            }}
          />
        ) : null}

        <input
          ref={inputRef}
          type="file"
          aria-label="Choose files"
          className="sr-only"
          accept={tool.accept}
          multiple={tool.multiple}
          onChange={(e) => {
            addFiles(e.target.files, settled ? "append" : "replace");
            e.target.value = "";
          }}
        />

        {job.status === "idle" && (
          <div
            className={
              options.kind === "scan"
                ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]"
                : undefined
            }
          >
            <button
              type="button"
              className="group/drop flex w-full flex-col items-center justify-center rounded-2xl px-4 py-6 text-center sm:py-10"
              onClick={() => inputRef.current?.click()}
            >
              <ToolIcon id={tool.id} className={cn("size-12 transition-transform duration-300 ease-out motion-reduce:transform-none sm:size-14", dragging ? "scale-110" : "group-hover/drop:-translate-y-1.5")} />
              <span className="mt-4 font-display text-2xl leading-tight font-bold tracking-[-0.025em] text-ink sm:text-[1.75rem]">
                {dragging ? "Let go." : `Drop ${dropLabel(tool)} here.`}
              </span>
              <span className="mt-1.5 max-w-md text-ink/80">
                They stay in this tab. Nothing is read until you press go.
              </span>
              <span className="mt-6 inline-flex h-12 items-center rounded-full bg-ink px-6 text-base font-semibold text-white transition-transform duration-150 ease-out group-active/drop:scale-[0.97]">
                {tool.multiple ? "Choose files" : "Choose a file"}
              </span>
            </button>
            {tool.id === "markdown-to-pdf" ? (
              <PasteMarkdown onFile={(file) => setFiles(usable([file]))} />
            ) : null}
            {options.kind === "scan" ? (
              <aside className="space-y-4 lg:border-l lg:border-ink/10 lg:pl-6">
                <h2 className="text-lg font-semibold text-ink">Camera</h2>
                {optionsPanel}
              </aside>
            ) : null}
          </div>
        )}

        {(settled || busy) && options.kind === "ask" && (
          <AskChat
            files={files}
            onFiles={(next) => setFiles(next.slice(0, 10))}
            onAddMore={() => inputRef.current?.click()}
          />
        )}

        {(settled || busy) && options.kind !== "ask" && (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-5 xl:grid-cols-[minmax(0,1fr)_25rem]">
            <div className={cn(
              "min-w-0 lg:min-h-[calc(100dvh-6.5rem)] lg:rounded-[1.75rem] lg:bg-surface lg:p-8 lg:shadow-[inset_0_1px_3px_rgb(31_29_38/0.12)]",
              studio ? "max-lg:contents lg:space-y-5" : "space-y-5",
            )}>
              {tool.kind === "media" && playable ? (
                <MediaPreview
                  key={playable.id}
                  file={playable.file}
                  options={options}
                  onOptions={setOptions}
                  disabled={locked}
                />
              ) : null}
              {tool.kind !== "media" && hasImagePreview(options) ? (
                <ImageEffectPreview files={files} options={options} onOptions={setOptions} disabled={locked} />
              ) : null}
              {options.kind === "scan" ? (
                <ScanStudio
                  files={files}
                  options={options}
                  onOptions={setOptions}
                  onFiles={setFiles}
                  onAddMore={() => inputRef.current?.click()}
                  disabled={locked}
                />
              ) : ownPreview && files.length < 2 ? (
                // The page itself is right below, so one file needs only its name; several get their cards.
                <div className="flex items-center gap-3 rounded-2xl bg-secondary px-3 py-2.5 lg:bg-card">
                  <SourceIcon className="size-4 shrink-0 text-signal" />
                  <span
                    className="min-w-0 flex-1 truncate text-sm font-medium text-ink"
                    title={files[0]?.name}
                  >
                    {files[0]?.name}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {files[0] ? formatBytes(files[0].size) : null}
                  </span>
                  {tool.multiple ? (
                    <Button type="button" size="sm" variant="outline" className="h-10 sm:h-7" disabled={locked} onClick={() => inputRef.current?.click()}>
                      Add more
                    </Button>
                  ) : null}
                  <button
                    type="button"
                    aria-label={`Remove ${files[0]?.name}`}
                    disabled={locked}
                    onClick={() => setFiles([])}
                    className="-my-1 -mr-1.5 inline-flex size-10 items-center justify-center rounded-full text-ink/60 hover:bg-ink/[0.06] hover:text-ink sm:size-8"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
              ) : (
                <FileList
                  tool={tool}
                  files={files}
                  previews={previews}
                  reorderable={reorderable}
                  disabled={locked}
                  onAddMore={() => inputRef.current?.click()}
                  onSortByName={() =>
                    setFiles(
                      [...files].sort((a, b) =>
                        a.name.localeCompare(b.name, undefined, {
                          numeric: true,
                        }),
                      ),
                    )
                  }
                  onMove={moveFile}
                  onRemove={(id) =>
                    setFiles(files.filter((file) => file.id !== id))
                  }
                />
              )}
              {pagePreview && pagedFile && options.kind === "split" ? (
                <SplitPreview
                  options={options}
                  onOptions={setOptions}
                  file={pagedFile.file}
                  pageCount={pageCount}
                  baseName={pagedFile.name.replace(/\.[^.]+$/, "")}
                  disabled={locked}
                />
              ) : null}
              {pagePreview && pagedFile && options.kind === "extract" ? (
                <PagePicker
                  file={pagedFile.file}
                  pageCount={pageCount}
                  value={options.range}
                  onChange={(range) => setOptions({ ...options, range })}
                  disabled={locked}
                />
              ) : null}
              {pagePreview && pagedFile && options.kind === "delete-pages" ? (
                <PagePicker
                  file={pagedFile.file}
                  pageCount={pageCount}
                  value={options.range}
                  onChange={(range) => setOptions({ ...options, range })}
                  disabled={locked}
                  prompt="Click the pages to delete"
                  allowAll={false}
                />
              ) : null}
              {options.kind === "image-redact" && files[0] ? (
                <ImageRedactCanvas
                  file={files[0].file}
                  options={options}
                  onOptions={setOptions}
                  disabled={locked}
                />
              ) : null}
              {options.kind === "compare" && files[0] && files[1] ? (
                <ComparePreview
                  left={files[0].file}
                  right={files[1].file}
                  leftPages={pdfPageCount(previews.get(files[0].id)?.facts)}
                  rightPages={pdfPageCount(previews.get(files[1].id)?.facts)}
                  pageIndex={options.pageIndex}
                  onPageIndex={(pageIndex) =>
                    setOptions({ ...options, pageIndex })
                  }
                  disabled={locked}
                />
              ) : null}
              {overlayFile && options.kind === "sign" ? (
                <SignCanvas
                  file={overlayFile}
                  placements={options.placements}
                  onPlacements={(placements) => setOptions({ kind: "sign", placements })}
                  pageCount={pageCount}
                  disabled={locked}
                />
              ) : null}
              {overlayFile && options.kind === "markup" ? (
                <MarkupCanvas
                  file={overlayFile}
                  marks={options.marks}
                  onMarks={(marks) => setOptions((now) => (now.kind === "markup" ? { ...now, marks } : now))}
                  pageCount={pageCount}
                  disabled={locked}
                />
              ) : null}
              {overlayFile && options.kind === "fill-form" ? (
                <FillFormCanvas
                  file={overlayFile}
                  options={options}
                  onOptions={setOptions}
                  disabled={locked}
                />
              ) : null}
              {overlayFile && options.kind === "edit" ? (
                <PdfEditCanvas
                  file={overlayFile}
                  marks={options.marks}
                  onMarks={(marks) => setOptions({ kind: "edit", marks })}
                  pageCount={pageCount}
                  disabled={locked}
                />
              ) : null}
              {overlayFile && options.kind === "redact" ? (
                <RedactOverlay
                  file={overlayFile}
                  options={options}
                  onOptions={setOptions}
                  pageCount={pageCount}
                  disabled={locked}
                />
              ) : null}
              {options.kind === "image-crop" && files[0] ? (
                <ImageCropOverlay
                  file={files[0].file}
                  box={options.box}
                  onBox={(box) => setOptions({ ...options, box })}
                  disabled={locked}
                  label="Keep this area"
                  outputSize={(size) => clampCanvasSize(size.width, size.height)}
                />
              ) : null}
              {options.kind === "extract-images" && files[0] ? (
                <ExtractImagesGrid
                  file={files[0].file}
                  baseName={files[0].name.replace(/\.[^.]+$/, "")}
                  options={options}
                  onOptions={setOptions}
                  disabled={locked}
                />
              ) : null}
              {options.kind === "convert-doc" && options.src === "csv" && files[0] ? (
                <CsvPreview
                  file={files[0].file}
                  options={options}
                  onOptions={(patch) => setOptions({ ...options, ...patch })}
                  disabled={locked}
                />
              ) : null}
              {optionsInCanvas && options.kind !== "edit" && options.kind !== "sign" && options.kind !== "fill-form" && optionsPanel}
            </div>

            {/*
              Wide screens: the panel sticks under the header, its settings
              scroll inside it and the action stays pinned at its foot, so
              the button never covers a setting.
            */}
            <aside className="lg:float lg:sticky lg:top-20 lg:flex lg:max-h-[calc(100dvh-6.5rem)] lg:flex-col lg:self-start lg:rounded-[1.75rem] lg:p-7">
              <div className="space-y-4 lg:-mx-1 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:px-1 lg:pb-1">
                <div>
                  {/* The page heading steps aside on wide screens, so its name and picture move here. */}
                  <div className="flex items-center gap-3.5">
                    <ToolIcon id={tool.id} className="hidden size-10 lg:block" />
                    <h2 className="font-display text-2xl leading-none font-bold text-ink lg:text-[1.75rem]">
                      {tool.title}
                    </h2>
                  </div>
                  <div className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
                    <p>{optionsHint(options, tool.actionLabel)}</p>
                    {batchHint(options, files.length) ? (
                      <p className="font-medium text-ink">{batchHint(options, files.length)}</p>
                    ) : null}
                    {largeJob && (
                      <p className="font-medium text-ink">
                        {tool.kind === "file"
                          ? "Large files can take a while. Keep this tab open until the job finishes."
                          : "This file is large for this device. Stay on Light, or expect a wait."}
                      </p>
                    )}
                    {reorderable && files.length > 1 && (
                      <p>Output follows the order of the cards.</p>
                    )}
                    {fileCountHint && <p className="font-medium text-ink">{fileCountHint}</p>}
                    {needsPair && tool.id !== "compare-pdfs" && files.length < 2 && (
                      <p className="font-medium text-ink">
                        {pairHint(tool)}
                      </p>
                    )}
                  </div>
                </div>

                {(!optionsInCanvas || options.kind === "fill-form") && optionsPanel}

                {job.status === "error" && (
                  <div
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                  >
                    {job.message}
                  </div>
                )}
              </div>
              <div className="mt-4 hidden border-t border-ink/10 pt-4 lg:block">
                {actionBar(true)}
              </div>
            </aside>
          </div>
        )}

        {job.status === "done" && (
          <ResultPanel
            builtNote={
              tool.ui === "translate" || tool.ui === "summarize"
                ? "Read in this tab. Only the text went to Google Gemini."
                : undefined
            }
            results={job.results}
            showSaving={SHRINK_TOOLS.has(tool.id)}
            continueTargets={continueToolsFor(
              tool.id,
              job.results.map((result) => ({ type: result.blob.type })),
            )}
            onContinue={continueWith}
            workflowHref={
              isWorkflowTool(tool.id) &&
              options.kind === initialOptions(tool.ui).kind &&
              optionsReady(options, confirmPassword)
                ? `/tools/workflow${shareFragment([{ toolId: tool.id, options }])}`
                : undefined
            }
          />
        )}

        {job.status !== "idle" && options.kind !== "ask" && (
          // On wide screens the settings panel carries these buttons, so this
          // bar is only for narrow screens and the result view.
          <div
            className={cn(
              "sticky bottom-0 -mx-5 -mb-5 mt-6 rounded-b-[1.75rem] border-t border-ink/10 bg-card/95 px-5 pb-5 pt-4 backdrop-blur sm:-mx-8 sm:-mb-8 sm:px-8 sm:pb-8",
              job.status !== "done" && "lg:hidden",
            )}
          >
            {actionBar(false)}
          </div>
        )}
      </div>
    </div>
  );
}

function ActionBar({
  tool,
  job,
  busy,
  canProcess,
  options,
  onReset,
  onProcess,
  fill = false,
}: {
  tool: ToolDefinition;
  job: JobState;
  busy: boolean;
  canProcess: boolean;
  options: ToolOptions;
  onReset: () => void;
  onProcess: () => void;
  /** The primary button takes the remaining width at every size. */
  fill?: boolean;
}) {
  const primary = cn("glossy h-13 flex-1 rounded-full px-6 text-base font-semibold", !fill && "sm:flex-none");
  return (
    <>
      {job.status === "processing" && (
        <div className="mb-3 space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-2 font-medium text-ink">
              <Loader2 className="size-4 animate-spin text-signal" />
              Working locally…
            </span>
            <span className="text-muted-foreground">{job.progress}%</span>
          </div>
          <Progress
            value={job.progress}
            aria-label="Processing"
            aria-valuetext={`${job.progress} percent`}
          />
        </div>
      )}
      <p className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="size-3" />
        {tool.ui === "ask"
          ? "The PDFs stay in this tab. Their text and your chat go to Google Gemini."
          : tool.ui === "translate"
            ? "The PDFs stay in this tab. Only their text goes to Google Gemini to be translated."
            : tool.ui === "summarize"
              ? "The PDFs stay in this tab. Only their text goes to Google Gemini to be summarized."
              : "Runs in this tab. Nothing is uploaded."}
      </p>
      <div className="flex items-center gap-2">
        <Button
          size="lg"
          variant="outline"
          className="h-13 rounded-full px-5"
          disabled={busy}
          onClick={onReset}
        >
          Start over
        </Button>
        {job.status === "done" ? (
          <Button
            size="lg"
            className={primary}
            onClick={() => {
              if (job.results.length === 1) {
                downloadBlob(job.results[0].blob, job.results[0].name);
                return;
              }
              void downloadAllResults(job.results);
            }}
          >
            <Download />
            {downloadLabel(job.results)}
          </Button>
        ) : (
          <Button
            size="lg"
            className={primary}
            disabled={!canProcess}
            onClick={onProcess}
          >
            {options.kind === "unlock" && options.lock === "restricted"
              ? "Remove restrictions"
              : tool.actionLabel}
          </Button>
        )}
      </div>
    </>
  );
}
