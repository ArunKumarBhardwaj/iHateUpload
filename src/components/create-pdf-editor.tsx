"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlignCenter, AlignLeft, AlignRight, Bold, Download, ImagePlus, Italic, Link2, List, ListOrdered, Loader2, Redo2, SeparatorHorizontal, Strikethrough, Table, Underline, Undo2,
  type LucideIcon,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckRow, Choice } from "@/components/workbench/controls";
import { buildPdf, cleanPaste, DEFAULT_SETUP, PAGE_BREAK, pdfName, tidyMarkup, type PageSetup } from "@/lib/create-pdf/build";
import { PAPER } from "@/lib/doc-render/flow";
import { MARGIN_PT } from "@/lib/doc-render/options";
import { setHandoff } from "@/lib/handoff";
import { cn, downloadBlob, formatBytes } from "@/lib/utils";

const COLORS = [["#14161c", "Black"], ["#c8102e", "Red"], ["#1d4ed8", "Blue"], ["#0f766e", "Green"]] as const;
const FAMILY = { sans: "Helvetica, Arial, sans-serif", serif: '"Times New Roman", Times, serif', mono: '"Courier New", Courier, monospace' };
const NEXT = [["sign-pdf", "Sign it"], ["protect-pdf", "Add a password"], ["compress-pdf", "Make it smaller"]] as const;

type State = { status: "idle" | "working" } | { status: "done"; file: File; pages: number; warnings: string[] } | { status: "error"; message: string };
const PLAIN: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

/** Write a document from nothing and save it as a PDF. What is typed lives in this page only. */
export function CreatePdfEditor() {
  const router = useRouter();
  const editorRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLInputElement>(null);
  const range = useRef<Range | null>(null);
  const styleId = useId();
  const [title, setTitle] = useState("");
  const [setup, setSetup] = useState<PageSetup>(DEFAULT_SETUP);
  const [on, setOn] = useState<Record<string, boolean>>({});
  const [block, setBlock] = useState("p");
  const [empty, setEmpty] = useState(true);
  const [link, setLink] = useState<string | null>(null);
  const [state, setState] = useState<State>({ status: "idle" });
  const unsaved = !empty && state.status !== "done";

  useEffect(() => {
    document.execCommand("defaultParagraphSeparator", false, "p");
    document.execCommand("styleWithCSS", false, "false");
    if (editorRef.current) seed(editorRef.current);
    const follow = () => {
      const selection = window.getSelection();
      const editor = editorRef.current;
      if (!selection?.rangeCount || !editor?.contains(selection.anchorNode)) return;
      range.current = selection.getRangeAt(0).cloneRange();
      setOn(Object.fromEntries(["bold", "italic", "underline", "strikeThrough", "insertUnorderedList", "insertOrderedList", "justifyCenter", "justifyRight"].map((name) => [name, document.queryCommandState(name)])));
      const tag = String(document.queryCommandValue("formatBlock")).toLowerCase();
      setBlock(["h1", "h2", "h3", "blockquote"].includes(tag) ? tag : "p");
    };
    document.addEventListener("selectionchange", follow);
    return () => document.removeEventListener("selectionchange", follow);
  }, []);

  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  /** Puts the cursor back where it was before a menu, a field or a file picker took it. */
  const focus = () => {
    const editor = editorRef.current;
    // A toolbar button leaves the cursor alone, and moving it to where it last was would lose a letter.
    if (!editor || document.activeElement === editor) return;
    editor.focus();
    const selection = window.getSelection();
    if (range.current && selection && editor.contains(range.current.commonAncestorContainer)) {
      selection.removeAllRanges();
      selection.addRange(range.current);
    }
  };
  const changed = () => {
    const editor = editorRef.current;
    if (editor) seed(editor);
    setEmpty(!editor || (!editor.textContent?.trim() && !editor.querySelector("img,table,hr")));
    setState((now) => (now.status === "idle" ? now : { status: "idle" }));
  };
  const run = (command: string, value?: string) => {
    focus();
    document.execCommand(command, false, value);
    if (editorRef.current) liftLists(editorRef.current);
    changed();
  };
  const set = (patch: Partial<PageSetup>) => {
    setSetup((now) => ({ ...now, ...patch }));
    setState((now) => (now.status === "done" ? { status: "idle" } : now));
  };

  const addImage = async (file: File | undefined) => {
    if (!file) return;
    try {
      const { src, width, height } = await readPicture(file);
      const spec = PAPER[setup.paper];
      // Page points to screen pixels, no wider than the text.
      const room = ((setup.landscape ? spec.height : spec.width) - 2 * MARGIN_PT[setup.margin]) / 0.75;
      const scale = Math.min(1, room / width);
      run("insertHTML", `<img src="${src}" width="${Math.round(width * scale)}" height="${Math.round(height * scale)}" alt="">`);
    } catch {
      setState({ status: "error", message: "That picture could not be opened. Try a JPG or PNG." });
    }
  };

  const addLink = () => {
    const address = (link ?? "").trim();
    setLink(null);
    if (!address) return;
    const href = /^(https?:|mailto:)/i.test(address) ? address : address.includes("@") && !address.includes("/") ? `mailto:${address}` : `https://${address}`;
    focus();
    if (window.getSelection()?.isCollapsed) {
      run("insertHTML", `<a href="${href.replace(/"/g, "%22").replace(/[<>]/g, "")}">${address.replace(/[&<>]/g, (c) => PLAIN[c])}</a>&nbsp;`);
    } else run("createLink", href);
  };

  const save = async () => {
    const editor = editorRef.current;
    if (!editor || empty) return;
    setState({ status: "working" });
    try {
      const name = pdfName(title || editor.querySelector("h1,h2")?.textContent || "");
      const out = await buildPdf(tidyMarkup(editor.innerHTML), name.slice(0, -4), setup);
      const file = new File([out.bytes as Uint8Array<ArrayBuffer>], name, { type: "application/pdf" });
      downloadBlob(file, name);
      setState({ status: "done", file, pages: out.pageCount, warnings: out.warnings });
    } catch (error) {
      setState({ status: "error", message: error instanceof Error ? error.message : "The PDF could not be made." });
    }
  };

  const paper = PAPER[setup.paper];
  const width = setup.landscape ? paper.height : paper.width;
  const gap = <span className="mx-0.5 hidden h-6 w-px bg-ink/10 sm:block" aria-hidden />;

  return (
    <div className="grid float rounded-[1.75rem] lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 rounded-t-[1.75rem] bg-secondary p-3 sm:p-6 lg:rounded-l-[1.75rem] lg:rounded-tr-none">
        <div className="z-20 rounded-2xl bg-card p-2 ring-1 ring-ink/8 md:sticky md:top-20">
          <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5">
            <label className="sr-only" htmlFor={styleId}>Text style</label>
            <select
              id={styleId}
              value={block}
              onChange={(event) => run("formatBlock", event.target.value)}
              className="mr-1 h-10 rounded-xl bg-ink/[0.05] px-3 text-sm font-medium text-ink sm:h-9"
            >
              <option value="p">Normal text</option>
              <option value="h1">Title</option>
              <option value="h2">Heading</option>
              <option value="h3">Small heading</option>
              <option value="blockquote">Quote</option>
            </select>
            <ToolButton label="Bold" Icon={Bold} on={on.bold} onPress={() => run("bold")} />
            <ToolButton label="Italic" Icon={Italic} on={on.italic} onPress={() => run("italic")} />
            <ToolButton label="Underline" Icon={Underline} on={on.underline} onPress={() => run("underline")} />
            <ToolButton label="Strike out" Icon={Strikethrough} on={on.strikeThrough} onPress={() => run("strikeThrough")} />
            {gap}
            {COLORS.map(([hex, name]) => (
              <button
                key={hex}
                type="button"
                title={`${name} text`}
                aria-label={`${name} text`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => run("foreColor", hex)}
                className="inline-flex size-9 items-center justify-center rounded-xl hover:bg-ink/[0.05] sm:size-7"
              >
                <span className="size-5 rounded-full border border-ink/10 sm:size-4" style={{ background: hex }} />
              </button>
            ))}
            {gap}
            <ToolButton label="Bullet list" Icon={List} on={on.insertUnorderedList} onPress={() => run("insertUnorderedList")} />
            <ToolButton label="Numbered list" Icon={ListOrdered} on={on.insertOrderedList} onPress={() => run("insertOrderedList")} />
            <ToolButton label="Align left" Icon={AlignLeft} onPress={() => run("justifyLeft")} />
            <ToolButton label="Centre" Icon={AlignCenter} on={on.justifyCenter} onPress={() => run("justifyCenter")} />
            <ToolButton label="Align right" Icon={AlignRight} on={on.justifyRight} onPress={() => run("justifyRight")} />
            {gap}
            <ToolButton label="Add a link" Icon={Link2} onPress={() => setLink(link === null ? "" : null)} />
            <ToolButton label="Add a picture" Icon={ImagePlus} onPress={() => imageRef.current?.click()} />
            <ToolButton label="Add a table" Icon={Table} onPress={() => run("insertHTML", `<table><tbody>${`<tr>${"<td><br></td>".repeat(3)}</tr>`.repeat(3)}</tbody></table><p><br></p>`)} />
            <ToolButton label="Start a new page" Icon={SeparatorHorizontal} onPress={() => run("insertHTML", `${PAGE_BREAK}<p><br></p>`)} />
            {gap}
            <ToolButton label="Undo" Icon={Undo2} onPress={() => run("undo")} />
            <ToolButton label="Redo" Icon={Redo2} onPress={() => run("redo")} />
          </div>
          {link !== null ? (
            <form
              className="mt-2 flex gap-2 border-t border-ink/8 pt-2"
              onSubmit={(event) => {
                event.preventDefault();
                addLink();
              }}
            >
              <Input autoFocus aria-label="Web or email address" placeholder="example.com" value={link} onChange={(event) => setLink(event.target.value)} className="h-10 flex-1" />
              <Button type="submit" className="h-10">Add link</Button>
            </form>
          ) : null}
          <input
            ref={imageRef}
            type="file"
            accept="image/*"
            className="sr-only"
            aria-label="Choose a picture"
            tabIndex={-1}
            onChange={(event) => {
              void addImage(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>

        <div className="@container relative mx-auto mt-4 bg-white text-[#14161c] shadow-[0_12px_28px_-18px_rgba(20,22,28,0.45)] ring-1 ring-ink/8" style={{ maxWidth: width / 0.75 }}>
          {empty ? (
            <p aria-hidden className="pointer-events-none absolute text-[#14161c]/45" style={pageStyle(setup, width)}>
              Start writing, or paste your text here…
            </p>
          ) : null}
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline
            aria-label="Document"
            spellCheck
            onInput={changed}
            onPaste={(event) => {
              const picture = [...event.clipboardData.files].find((file) => file.type.startsWith("image/"));
              const html = event.clipboardData.getData("text/html");
              if (!html && !picture) return;
              event.preventDefault();
              if (html) run("insertHTML", cleanPaste(html));
              else void addImage(picture);
            }}
            onDrop={(event) => {
              event.preventDefault();
              void addImage([...event.dataTransfer.files].find((file) => file.type.startsWith("image/")));
            }}
            className="pdf-writer min-h-[60vh] outline-none"
            style={pageStyle(setup, width)}
          />
        </div>
      </div>

      <aside className="p-5 sm:p-6 lg:border-l lg:border-ink/10">
        <div className="space-y-5 lg:sticky lg:top-24">
          <div className="space-y-2">
            <label htmlFor="pdf-title" className="text-sm font-medium text-ink">File name</label>
            <Input id="pdf-title" value={title} placeholder="document" onChange={(event) => setTitle(event.target.value)} className="h-10" />
          </div>
          <Choice label="Paper" value={setup.paper} items={[["a4", "A4"], ["letter", "Letter"], ["legal", "Legal"], ["a5", "A5"], ["a3", "A3"]]} disabled={false} onPick={(value) => set({ paper: value })} />
          <Choice label="Direction" value={setup.landscape ? "wide" : "tall"} items={[["tall", "Portrait"], ["wide", "Landscape"]]} disabled={false} onPick={(value) => set({ landscape: value === "wide" })} />
          <Choice label="Margins" value={setup.margin} items={[["narrow", "Narrow"], ["normal", "Normal"], ["wide", "Wide"]]} disabled={false} onPick={(value) => set({ margin: value })} />
          <Choice label="Font" value={setup.font} items={[["sans", "Sans"], ["serif", "Serif"], ["mono", "Typewriter"]]} disabled={false} onPick={(value) => set({ font: value })} />
          <Choice label="Text size" value={setup.fontSize} items={[[10, "10"], [11, "11"], [12, "12"], [14, "14"], [16, "16"]]} disabled={false} onPick={(value) => set({ fontSize: value })} />
          <CheckRow label="Page numbers" checked={setup.pageNumbers} disabled={false} onChange={(pageNumbers) => set({ pageNumbers })} />
          <Button type="button" className="pressable h-12 w-full rounded-full text-base font-semibold" disabled={empty || state.status === "working"} onClick={() => void save()}>
            {state.status === "working" ? <Loader2 className="size-5 animate-spin" /> : <Download className="size-5" />}
            Create PDF
          </Button>
          <div aria-live="polite" className="text-sm">
            {state.status === "error" ? <p className="text-destructive">{state.message}</p> : null}
            {state.status === "done" ? (
              <div className="space-y-3">
                <p className="text-ink">
                  Saved {state.file.name}: {state.pages} page{state.pages === 1 ? "" : "s"}, {formatBytes(state.file.size)}.
                </p>
                {state.warnings.map((warning) => <p key={warning} className="text-muted-foreground">{warning}</p>)}
                <div className="flex flex-wrap gap-2">
                  {NEXT.map(([slug, label]) => (
                    <Button
                      key={slug}
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-10 sm:h-8"
                      onClick={() => {
                        setHandoff({ files: [state.file], from: "create-pdf" });
                        router.push(`/tools/${slug}`);
                      }}
                    >
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
            ) : null}
            {state.status === "idle" ? <p className="text-muted-foreground">Nothing you write is stored or sent. Save the PDF before you close this page.</p> : null}
          </div>
        </div>
      </aside>
    </div>
  );
}

/**
 * Browsers start a list inside the paragraph it came from, and later commands tear that apart.
 * Swapping the paragraph for what it holds keeps every block at the top, with the cursor where it was.
 */
function liftLists(editor: HTMLElement) {
  for (const list of editor.querySelectorAll("p > ul, p > ol")) {
    const paragraph = list.parentElement!;
    const selection = window.getSelection();
    const [node, offset] = [selection?.anchorNode, selection?.anchorOffset ?? 0];
    paragraph.replaceWith(...paragraph.childNodes);
    if (node?.isConnected) selection!.collapse(node, offset);
  }
}

/** There is always a paragraph to type in: browsers lose the cursor when styling a page with none. */
function seed(editor: HTMLElement) {
  if (editor.firstElementChild && editor.firstElementChild.tagName !== "BR") return;
  if (editor.textContent) return;
  editor.innerHTML = "<p><br></p>";
  if (document.activeElement === editor) window.getSelection()?.collapse(editor.firstChild, 0);
}

function ToolButton({ label, Icon, on, onPress }: { label: string; Icon: LucideIcon; on?: boolean; onPress: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={on}
      // Keeps the cursor and selection in the text.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
      className={cn("pressable inline-flex size-10 items-center justify-center rounded-xl sm:size-8", on ? "bg-signal/12 text-signal-ink" : "text-ink/70 hover:bg-ink/[0.05] hover:text-ink")}
    >
      <Icon className="size-[18px]" aria-hidden />
    </button>
  );
}

/** The sheet on screen: the real margins and text size, easing in on small screens. */
const pageStyle = (setup: PageSetup, width: number): React.CSSProperties => ({
  padding: `min(${((MARGIN_PT[setup.margin] / width) * 100).toFixed(2)}cqw, ${MARGIN_PT[setup.margin] / 0.75}px)`,
  fontFamily: FAMILY[setup.font],
  fontSize: `${setup.fontSize}pt`,
  lineHeight: 1.3,
});

/** PNG and JPEG as they are; anything else the browser opens becomes a PNG, and huge photos are brought down. */
async function readPicture(file: File): Promise<{ src: string; width: number; height: number }> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const src = canvas.toDataURL(file.type === "image/jpeg" ? "image/jpeg" : "image/png", 0.9);
  return { src, width, height };
}
