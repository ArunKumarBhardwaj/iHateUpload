"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { useMyTools } from "@/components/star-tool";
import { ToolIcon } from "@/components/tool-icon";
import { toolsForFiles } from "@/lib/file-match";
import { setHandoff } from "@/lib/handoff";
import { AREAS, knownTools, POPULAR, type AreaId } from "@/lib/tool-areas";
import type { ToolDefinition, ToolId } from "@/lib/tools";
import { cn, formatBytes } from "@/lib/utils";

const AREA_CARDS: Record<AreaId, { line: string; show: ToolId[] }> = {
  pdf: { line: "Everything for a PDF", show: ["merge-pdf", "compress-pdf", "pdf-to-word", "sign-pdf"] },
  images: { line: "Edit, frame and convert", show: ["compress-image", "photo-editor", "screenshot-studio", "heic-to-jpg"] },
  media: { line: "Make it fit, or take the sound", show: ["compress-video", "trim-video", "convert-audio"] },
  files: { line: "Zip, check and generate", show: ["extract-zip", "file-checksum", "password-generator", "qr-generator"] },
};

export function HomePage({ toolCount }: { toolCount: number }) {
  const router = useRouter();
  const mine = useMyTools();
  const yours = useMemo(() => knownTools([...new Set([...mine.starred, ...mine.recent])]).slice(0, 8), [mine]);

  // Groups used to live on this page, so old links like /#security still have to land.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) router.replace(hash === "all-tools" ? "/tools" : `/tools#${hash}`);
  }, [router]);

  return (
    <div className="mx-auto max-w-[84rem] px-5 text-ink sm:px-8">
      <Hero />

      <section aria-labelledby="popular" className="float rounded-[1.75rem] px-2 py-6 sm:px-6 sm:py-8">
        <h2 id="popular" className="sr-only">
          Popular tools
        </h2>
        <Shelf tools={knownTools(POPULAR)} />
      </section>

      {yours.length ? (
        <section aria-labelledby="yours" className="float mt-5 rounded-[1.75rem] px-2 py-6 sm:px-6">
          <h2 id="yours" className="px-3 pb-4 text-2xl font-bold">
            Yours
          </h2>
          <Shelf tools={yours} />
        </section>
      ) : null}

      <section aria-label="Tools by kind of file" className="mt-5 grid gap-5 sm:grid-cols-2 @min-[62rem]:grid-cols-4">
        {AREAS.map((area) => {
          const { line, show } = AREA_CARDS[area.id];
          return (
            <Link key={area.id} href={`/tools#${area.id}`} className="float pressable lift rounded-[1.75rem] p-6 sm:p-7">
              <h2 className="text-[1.65rem] leading-none font-bold">{area.title}</h2>
              <p className="mt-1.5 text-muted-foreground">{line}</p>
              <span className="mt-6 -ml-1 flex gap-1.5">
                {show.map((id) => (
                  <ToolIcon key={id} id={id} className="size-14" />
                ))}
              </span>
            </Link>
          );
        })}
      </section>

      <section className="grid gap-x-16 gap-y-8 py-20 sm:py-28 @min-[60rem]:grid-cols-[1fr_1.35fr]">
        <div>
          <h2 className="max-w-md text-5xl leading-[0.98] font-bold sm:text-6xl">Turn off your wifi and try it</h2>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-muted-foreground">
            Open a tool, go offline, and it still works. That is the simplest proof that your file never goes anywhere.
          </p>
          <p className="mt-5">
            <Link href="/privacy" className="font-semibold text-signal-ink underline underline-offset-4">
              How your files stay private
            </Link>
          </p>
        </div>
        <dl className="divide-y divide-ink/10 border-y border-ink/10">
          {[
            ["Your device does the work", "Each tool runs in your browser, like a calculator. There is no server to send files to."],
            ["Free, with nothing held back", `All ${toolCount} tools, with no account and no watermark.`],
            ["Close the tab and it’s gone", "We keep no copies, because we never had one."],
          ].map(([title, body]) => (
            <div key={title} className="grid gap-1 py-6 sm:grid-cols-[15rem_1fr] sm:gap-6">
              <dt className="font-display text-xl leading-tight font-bold">{title}</dt>
              <dd className="leading-relaxed text-muted-foreground">{body}</dd>
            </div>
          ))}
          {/* The three AI tools are the one exception, so the page says so. */}
          <div className="grid gap-1 py-6 sm:grid-cols-[15rem_1fr] sm:gap-6">
            <dt className="font-display text-xl leading-tight font-bold">Three tools need the internet</dt>
            <dd className="leading-relaxed text-muted-foreground">
              Ask, Translate and Summarize PDF send the text of your PDF to Google Gemini. Each one says so before you start.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

/** Tools as objects on a shelf: the drawing first, its name under it. */
function Shelf({ tools }: { tools: readonly ToolDefinition[] }) {
  return (
    <ul className="grid grid-cols-3 gap-y-3 min-[480px]:grid-cols-4 @min-[52rem]:grid-cols-8">
      {tools.map((tool) => (
        <li key={tool.id} className="max-[479px]:nth-16:hidden">
          <Link href={`/tools/${tool.slug}`} className="pressable group flex h-full flex-col items-center gap-1.5 rounded-2xl px-0.5 py-3 text-center hover:bg-ink/[0.035]">
            <ToolIcon id={tool.id} className="size-16 transition-transform duration-200 ease-out group-hover:-translate-y-1 motion-reduce:transform-none sm:size-[4.75rem]" />
            <span className="text-[13px] leading-tight font-semibold sm:text-sm @min-[68rem]:text-[15px]">{tool.title}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Where each object lies around the headline on a wide screen. */
const AROUND: [ToolId, string][] = [
  ["pdf-to-word", "top-[10%] left-[1%] size-[min(13cqw,11rem)] -rotate-6"],
  ["compress-image", "top-[52%] left-0 size-[min(11cqw,9rem)] rotate-6"],
  ["extract-zip", "top-[66%] left-[13%] size-[min(9cqw,7rem)] -rotate-3"],
  ["protect-pdf", "top-[10%] right-[1%] size-[min(13cqw,11rem)] rotate-6"],
  ["trim-video", "top-[51%] right-0 size-[min(12cqw,10rem)] -rotate-6"],
  ["convert-audio", "top-[68%] right-[14%] size-[min(9cqw,7rem)] rotate-3"],
];

/** The promise and the one thing to do. A file dropped anywhere on the page lands here too. */
function Hero() {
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
    <section className="relative flex min-h-[26rem] items-center justify-center py-10 sm:py-14 lg:min-h-[31rem]">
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
          <div className="hidden @min-[60rem]:block" aria-hidden>
            {AROUND.map(([id, place]) => (
              <span key={id} className={cn("absolute transition-transform duration-500 ease-out motion-reduce:transition-none", place, dragging && "scale-110")}>
                <ToolIcon id={id} className="size-full" />
              </span>
            ))}
          </div>
          <div className="relative text-center">
            <div className="mb-5 flex justify-center gap-1 @min-[60rem]:hidden" aria-hidden>
              {(["pdf-to-word", "compress-image", "protect-pdf", "trim-video"] as const).map((id, index) => (
                <ToolIcon key={id} id={id} className={cn("size-16 sm:size-20", index % 2 ? "translate-y-2 rotate-6" : "-rotate-6")} />
              ))}
            </div>
            <h1 className="text-[clamp(2.9rem,12vw,4.6rem)] @min-[76rem]:text-[5.4rem] leading-[0.95] font-bold tracking-[-0.03em]">
              {dragging ? (
                <>
                  Let go.{" "}
                  <br />
                  It stays with you.
                </>
              ) : (
                <>
                  Little tools{" "}
                  <br />
                  for stubborn files
                </>
              )}
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-snug text-muted-foreground sm:text-xl">
              Free, private and quick. Your files never leave your device.
            </p>
            <button type="button" onClick={() => inputRef.current?.click()} className="glossy pressable mt-7 inline-flex h-14 items-center rounded-full px-8 text-lg font-semibold">
              Open a file
            </button>
          </div>
        </>
      ) : (
        <div className="float w-full max-w-4xl rounded-[1.75rem] p-5 sm:p-8">
          <div className="flex items-baseline justify-between gap-4">
            <p className="min-w-0 truncate text-muted-foreground">
              {files.length === 1 ? files[0].name : `${files.length} files`}, {size}
            </p>
            <button type="button" onClick={() => setFiles([])} className="shrink-0 font-medium text-signal-ink underline-offset-4 hover:underline">
              Start over
            </button>
          </div>
          <h1 className="mt-3 text-4xl leading-none font-bold sm:text-5xl">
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
                    <ToolIcon id={tool.id} className="size-12 sm:size-14" />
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
