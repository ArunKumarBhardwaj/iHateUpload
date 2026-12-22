"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { FOLDER_ICON } from "@/components/folder-icons";
import { LiveSheet } from "@/components/home/live-sheet";
import { useMyTools } from "@/components/star-tool";
import { ToolIcon } from "@/components/tool-icon";
import { toolsForFiles } from "@/lib/file-match";
import { setHandoff } from "@/lib/handoff";
import { knownTools } from "@/lib/tool-areas";
import { folders } from "@/lib/tool-folders";
import type { ToolId } from "@/lib/tools";
import { cn, formatBytes } from "@/lib/utils";

/** What most people come for, one or two from each kind of file. */
const START: ToolId[] = ["merge-pdf", "compress-pdf", "edit-pdf", "sign-pdf", "pdf-to-word", "compress-image", "background-remover", "compress-video"];

export function HomePage({ toolCount }: { toolCount: number }) {
  const router = useRouter();
  const mine = useMyTools();
  const yours = useMemo(() => knownTools([...new Set([...mine.starred, ...mine.recent])]).slice(0, 4), [mine]);

  // Groups used to live on this page, so old links like /#security still have to land.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) router.replace(hash === "all-tools" ? "/tools" : `/tools#${hash}`);
  }, [router]);

  return (
    <div className="text-ink">
      <div className="mx-auto max-w-[80rem] px-5 pt-5 sm:px-8 sm:pt-8">
        <Hero toolCount={toolCount} />

        {yours.length ? (
          <section aria-labelledby="yours" className="pt-10">
            <h2 id="yours" className={title}>
              Pick up where you left off
            </h2>
            <ul className="mt-2 grid grid-cols-2 gap-x-3 @min-[52rem]:grid-cols-4">
              {yours.map((tool) => (
                <li key={tool.id}>
                  <Link href={`/tools/${tool.slug}`} className="-mx-2 flex min-h-12 items-center gap-3 rounded-xl px-2 text-[15px] leading-tight font-medium hover:bg-ink/[0.045]">
                    <ToolIcon id={tool.id} className="size-6" />
                    {tool.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="popular" className="pt-10">
          <h2 id="popular" className={title}>
            Popular
          </h2>
          <ul className="mt-4 grid grid-cols-2 gap-3 @min-[52rem]:grid-cols-4">
            {knownTools(START).map((tool) => (
              <li key={tool.id}>
                <Link href={`/tools/${tool.slug}`} className="pressable flex h-full flex-col rounded-2xl border border-ink/12 p-4 hover:border-ink/30">
                  <ToolIcon id={tool.id} />
                  <span className="mt-3 text-base leading-tight font-semibold">{tool.title}</span>
                  <span className="mt-1 line-clamp-2 text-sm leading-snug text-muted-foreground max-sm:hidden">{firstSentence(tool.description)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="browse" className="pt-12">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="browse" className={title}>
              Browse all tools
            </h2>
            <Link href="/tools" className="shrink-0 text-[15px] font-semibold text-signal-ink underline-offset-4 hover:underline">
              See all {toolCount}
            </Link>
          </div>
          <div className="mt-4 grid gap-x-10 @min-[40rem]:grid-cols-2 @min-[60rem]:grid-cols-3">
            {folders.map((folder) => {
              const Icon = FOLDER_ICON[folder.id];
              return (
                <section key={folder.id} aria-labelledby={`browse-${folder.id}`} className="border-t border-ink/12 py-5">
                  <h3 id={`browse-${folder.id}`}>
                    <Link href={`/tools#${folder.id}`} className="flex min-h-9 items-center gap-2.5 text-base font-semibold hover:text-signal-ink">
                      <Icon size={19} strokeWidth={1.75} aria-hidden />
                      {folder.title}
                      <span className="text-sm font-normal text-muted-foreground tabular-nums">{folder.tools.length}</span>
                    </Link>
                  </h3>
                  <ul className="mt-1 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-3">
                    {folder.sections.map((group) => (
                      <li key={group.id}>
                        <Link href={`/tools#${group.id}`} className="flex min-h-11 items-center text-[15px] leading-tight text-muted-foreground underline-offset-4 hover:text-ink hover:underline sm:min-h-8 sm:pl-[1.8rem]">
                          {group.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="private" className="mt-8 border-t border-ink/12 pt-10 pb-8">
          <h2 id="private" className={title}>
            Turn off your wifi and try it
          </h2>
          <p className="mt-2 max-w-2xl leading-relaxed text-muted-foreground">
            The tools run in your browser, so they still work offline. There is no account, no watermark and no copy kept.{" "}
            <Link href="/privacy" className="font-semibold text-signal-ink underline underline-offset-4">
              How your files stay private
            </Link>
          </p>
          {/* The three AI tools are the one exception, so the page says so. */}
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
            Three tools need the internet: Ask, Translate and Summarize PDF send the text of your PDF to Google Gemini. Each one says so before you start.
          </p>
        </section>
      </div>
    </div>
  );
}

const title = "text-xl font-bold sm:text-[1.375rem]";
const firstSentence = (text: string) => text.match(/^.+?[.](?= |$)/)?.[0] ?? text;

/** The promise and the one thing to do. A file dropped anywhere on the page lands here too. */
function Hero({ toolCount }: { toolCount: number }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const matches = useMemo(() => toolsForFiles(files).slice(0, 9), [files]);

  useEffect(() => {
    let depth = 0;
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;
    const enter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth += 1;
      setDragging(true);
    };
    const over = (event: DragEvent) => {
      if (hasFiles(event)) event.preventDefault();
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const drop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      depth = 0;
      setDragging(false);
      const dropped = event.dataTransfer?.files;
      if (dropped?.length) {
        setFiles(Array.from(dropped));
        window.scrollTo({ top: 0 });
      }
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragover", over);
    window.addEventListener("dragleave", leave);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragover", over);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("drop", drop);
    };
  }, []);

  const size = formatBytes(files.reduce((sum, file) => sum + file.size, 0));

  return (
    <section
      className={cn(
        "overflow-hidden rounded-3xl",
        files.length === 0 ? "grid bg-banner @min-[52rem]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]" : "border border-ink/12 p-5 sm:p-8",
      )}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        tabIndex={-1}
        className="sr-only"
        aria-label="Choose files to work on"
        onChange={(event) => {
          if (event.target.files?.length) setFiles(Array.from(event.target.files));
          event.target.value = "";
        }}
      />
      {files.length === 0 ? (
        <>
          <div className="flex flex-col justify-center px-6 pt-8 pb-4 sm:px-10 @min-[52rem]:py-8">
            <h1 className="max-w-[17ch] text-[1.75rem] leading-[1.12] font-bold text-balance sm:text-[2.125rem]">
              {dragging ? "Let go. It stays with you." : "Edit PDFs and photos without uploading them"}
            </h1>
            <p className="mt-3 max-w-[25rem] leading-normal text-ink/80">
              {toolCount} free tools that run in your browser, so your files stay on your device.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
              <button type="button" onClick={() => inputRef.current?.click()} className="pressable inline-flex h-12 items-center rounded-full bg-ink px-6 text-base font-semibold text-white hover:bg-ink/85">
                Open a file
              </button>
              <p className="text-sm text-ink/80 max-sm:hidden">or drop one anywhere here</p>
            </div>
          </div>
          <LiveSheet />
        </>
      ) : (
        <div className="w-full max-w-4xl">
          <div className="flex items-baseline justify-between gap-4">
            <p className="min-w-0 truncate text-muted-foreground">
              {files.length === 1 ? files[0].name : `${files.length} files`}, {size}
            </p>
            <button type="button" onClick={() => setFiles([])} className="shrink-0 font-medium text-signal-ink underline-offset-4 hover:underline">
              Start over
            </button>
          </div>
          <h1 className="mt-2 text-2xl leading-tight font-bold sm:text-[1.75rem]">
            {matches.length ? "What should happen to it?" : "Nothing here opens this yet"}
          </h1>
          {matches.length ? (
            <ul className="mt-6 grid grid-cols-2 gap-x-2 gap-y-1 md:grid-cols-3">
              {matches.map((tool, index) => (
                <li key={tool.id} className="enter" style={{ "--i": index } as React.CSSProperties}>
                  <button
                    type="button"
                    onClick={() => {
                      setHandoff({ files, from: "home" });
                      router.push(`/tools/${tool.slug}`);
                    }}
                    className="pressable flex w-full items-center gap-3 rounded-2xl p-2 text-left text-[15px] leading-tight font-semibold hover:bg-ink/[0.04] sm:gap-4 sm:p-3 sm:text-base"
                  >
                    <ToolIcon id={tool.id} className="size-8" />
                    {tool.shortTitle}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-muted-foreground">
              You can still <Link href="/tools/create-zip" className="font-medium text-signal-ink underline underline-offset-4">put it in a ZIP</Link> or{" "}
              <Link href="/tools/encrypt-file" className="font-medium text-signal-ink underline underline-offset-4">lock it with a password</Link>.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
