"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ArrowUpRight, Circle, Highlighter, MessageSquare, Minus, MousePointer2, PenLine, Redo2, Square, Strikethrough, Trash2, Type, Underline, Undo2,
  type LucideIcon,
} from "lucide-react";

import { PageStrip } from "@/components/workbench/page-strip";
import { Button } from "@/components/ui/button";
import {
  arrowHead, markupBounds, markupReady, moveMarkup, nearWord, selectWords, SHAPES, splitWords, TEXT_LINE, TEXT_MARKS,
  type Box, type Markup, type MarkupKind, type Point, type Word,
} from "@/lib/markup/model";
import { loadPdfJs } from "@/lib/pdfjs";
import { cn } from "@/lib/utils";

type Tool = "select" | MarkupKind;
const TOOLS: { id: Tool; label: string; Icon: LucideIcon; hint: string }[] = [
  { id: "highlight", label: "Highlight", Icon: Highlighter, hint: "Drag over words to highlight them. On a scan, drag a box." },
  { id: "underline", label: "Underline", Icon: Underline, hint: "Drag over words to underline them." },
  { id: "strike", label: "Strike out", Icon: Strikethrough, hint: "Drag over words to cross them out." },
  { id: "pen", label: "Pen", Icon: PenLine, hint: "Draw on the page with a finger, pen or mouse." },
  { id: "arrow", label: "Arrow", Icon: ArrowUpRight, hint: "Drag from the tail to the tip." },
  { id: "line", label: "Line", Icon: Minus, hint: "Drag to draw a line." },
  { id: "rect", label: "Box", Icon: Square, hint: "Drag to draw a box." },
  { id: "ellipse", label: "Circle", Icon: Circle, hint: "Drag to draw a circle." },
  { id: "note", label: "Note", Icon: MessageSquare, hint: "Click where the note belongs, then type it." },
  { id: "text", label: "Text", Icon: Type, hint: "Click where the words go, then type them." },
  { id: "select", label: "Select", Icon: MousePointer2, hint: "Click a mark to move it, comment on it or delete it." },
];
const COLORS = [
  { hex: "#ffd60a", name: "Yellow" },
  { hex: "#5ad17a", name: "Green" },
  { hex: "#ff7ab6", name: "Pink" },
  { hex: "#e11d2e", name: "Red" },
  { hex: "#1d6fe0", name: "Blue" },
  { hex: "#14161c", name: "Black" },
];
const SIZES = [
  { label: "Thin", width: 1.5, text: 11 },
  { label: "Medium", width: 3, text: 14 },
  { label: "Thick", width: 6, text: 20 },
];

type PageView = { url: string; width: number; height: number; words: Word[] };
type Drag =
  | { kind: "new"; from: Point; mark: Markup; onText: boolean }
  | { kind: "move"; from: Point; origin: Markup; before: Markup[]; corner?: number };

const boxOf = (a: Point, b: Point): Box => ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) });

export function MarkupCanvas({
  file,
  marks,
  onMarks,
  pageCount,
  disabled,
}: {
  file: File;
  marks: Markup[];
  onMarks: (marks: Markup[]) => void;
  pageCount: number;
  disabled: boolean;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const past = useRef<Markup[][]>([]);
  const future = useRef<Markup[][]>([]);
  const [steps, setSteps] = useState({ undo: 0, redo: 0 });
  const [view, setView] = useState<PageView | null>(null);
  const [pageIndex, setPageIndex] = useState(0);
  const [tool, setTool] = useState<Tool>("highlight");
  // Highlights start yellow; a yellow pen line or word would not be readable, so those start red.
  const [textColor, setTextColor] = useState(COLORS[0].hex);
  const [lineColor, setLineColor] = useState(COLORS[3].hex);
  const [size, setSize] = useState(1);
  const [draft, setDraft] = useState<Markup | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [seenFile, setSeenFile] = useState(file);
  if (seenFile !== file) {
    setSeenFile(file);
    setPageIndex(0);
    setSelectedId(null);
    setSteps({ undo: 0, redo: 0 });
  }
  useEffect(() => {
    past.current = [];
    future.current = [];
  }, [file]);

  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    void (async () => {
      const { getDocument } = await loadPdfJs();
      const doc = await getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
      try {
        const page = await doc.getPage(Math.min(pageIndex, doc.numPages - 1) + 1);
        // A page can declare bigger units; marks are kept in the page's own.
        const unit = page.getViewport({ scale: 1 / (page.userUnit || 1) });
        const shown = page.getViewport({ scale: Math.min(3, 1600 / unit.width) / (page.userUnit || 1) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.floor(shown.width));
        canvas.height = Math.max(1, Math.floor(shown.height));
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvas, canvasContext: ctx, viewport: shown }).promise;
        const content = await page.getTextContent();
        const words: Word[] = [];
        for (const item of content.items) {
          if (!("str" in item) || !item.str.trim()) continue;
          const [a, b, c, d, x, y] = item.transform;
          const along = Math.hypot(a, b) || 1;
          const up = Math.hypot(c, d) || 1;
          // Letters hang a little below the line they sit on.
          const at = (run: number, rise: number) => {
            const [px, py] = unit.convertToViewportPoint(x + (a / along) * run + (c / up) * rise, y + (b / along) * run + (d / up) * rise);
            return { x: px, y: py };
          };
          const height = item.height || up;
          const box = boxOf(at(0, -0.22 * height), at(item.width, 0.88 * height));
          ctx.font = `20px ${content.styles[item.fontName]?.fontFamily ?? "sans-serif"}`;
          if (box.h > box.w * 1.5 && item.str.trim().length > 2) words.push(box); // Sideways text: the whole run.
          else words.push(...splitWords(item.str, box, (text) => ctx.measureText(text).width));
        }
        page.cleanup();
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        canvas.width = 0;
        canvas.height = 0;
        if (!blob || cancelled) return;
        url = URL.createObjectURL(blob);
        setView({ url, width: unit.width, height: unit.height, words });
      } finally {
        await doc.loadingTask.destroy();
      }
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, pageIndex]);

  const selected = marks.find((mark) => mark.id === selectedId) ?? null;
  const forText = (kind: Tool) => kind === "highlight" || kind === "note";
  const activeKind = selected?.kind ?? tool;
  const color = selected?.color ?? (forText(tool) ? textColor : lineColor);
  const badges: Record<number, number> = {};
  for (const mark of marks) badges[mark.pageIndex] = (badges[mark.pageIndex] ?? 0) + 1;

  const remember = (before: Markup[]) => {
    past.current.push(before);
    if (past.current.length > 100) past.current.shift();
    future.current = [];
    setSteps({ undo: past.current.length, redo: 0 });
  };
  const commit = (next: Markup[]) => {
    remember(marks);
    onMarks(next);
  };
  const step = (from: { current: Markup[][] }, to: { current: Markup[][] }) => {
    const next = from.current.pop();
    if (!next) return;
    to.current.push(marks);
    onMarks(next);
    setSelectedId(null);
    setSteps({ undo: past.current.length, redo: future.current.length });
  };
  const undo = () => step(past, future);
  const redo = () => step(future, past);
  const change = (patch: Partial<Markup>) => onMarks(marks.map((mark) => (mark.id === selectedId ? { ...mark, ...patch } : mark)));
  const remove = () => {
    if (!selectedId) return;
    commit(marks.filter((mark) => mark.id !== selectedId));
    setSelectedId(null);
  };
  /** Leaves the selected mark; a note or text nobody typed into goes away. */
  const deselect = (): Markup[] => {
    setSelectedId(null);
    if (!selected || markupReady(selected)) return marks;
    const kept = marks.filter((mark) => mark.id !== selected.id);
    onMarks(kept);
    return kept;
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (disabled) return;
    const target = event.target;
    if (event.key === "Escape") deselect();
    if (target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    const key = event.key.toLowerCase();
    if ((event.metaKey || event.ctrlKey) && (key === "z" || key === "y")) {
      event.preventDefault();
      if (event.shiftKey || key === "y") redo();
      else undo();
    } else if ((key === "backspace" || key === "delete") && selectedId) {
      event.preventDefault();
      remove();
    }
  });
  useEffect(() => {
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pointOf = (event: React.PointerEvent): Point => {
    const rect = svgRef.current!.getBoundingClientRect();
    const share = (v: number) => Math.min(1, Math.max(0, v));
    return {
      x: share((event.clientX - rect.left) / rect.width) * view!.width,
      y: share((event.clientY - rect.top) / rect.height) * view!.height,
    };
  };

  const onDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (disabled || !view || event.button !== 0) return;
    const p = pointOf(event);
    const kept = deselect();
    if (tool === "select") return;
    event.preventDefault();
    const mark: Markup = {
      id: crypto.randomUUID(),
      pageIndex,
      kind: tool,
      color: forText(tool) ? textColor : lineColor,
      size: tool === "text" ? SIZES[size].text : SIZES[size].width,
      points: TEXT_MARKS.includes(tool) ? [] : [p],
      boxes: [],
      text: "",
    };
    if (tool === "note" || tool === "text") {
      // Keep the whole of it on the page.
      const top = tool === "text" ? Math.max(0, p.y - mark.size / 2) : Math.min(p.y, view.height - 20);
      remember(kept);
      onMarks([...kept, { ...mark, points: [{ x: Math.min(p.x, view.width - 20), y: top }] }]);
      setSelectedId(mark.id);
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { kind: "new", from: p, mark, onText: nearWord(view.words, p) };
    setDraft(mark);
  };

  const startMove = (event: React.PointerEvent, mark: Markup, corner?: number) => {
    if (disabled || (tool !== "select" && mark.id !== selectedId)) return;
    event.preventDefault();
    event.stopPropagation();
    if (mark.id !== selectedId) deselect();
    svgRef.current?.setPointerCapture(event.pointerId);
    setSelectedId(mark.id);
    drag.current = { kind: "move", from: pointOf(event), origin: mark, before: marks, corner };
  };

  const onMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const active = drag.current;
    if (!active || !view) return;
    const p = pointOf(event);
    if (active.kind === "new") {
      const { mark } = active;
      if (mark.kind === "pen") {
        // Every sample the pointer took, not one per frame, so quick curves stay round.
        const samples = event.nativeEvent.getCoalescedEvents?.() ?? [];
        const rect = svgRef.current!.getBoundingClientRect();
        const path = [...mark.points];
        for (const s of samples.length ? samples : [event]) {
          const q = { x: ((s.clientX - rect.left) / rect.width) * view.width, y: ((s.clientY - rect.top) / rect.height) * view.height };
          const last = path[path.length - 1];
          if (Math.hypot(q.x - last.x, q.y - last.y) > 0.8) path.push(q);
        }
        active.mark = { ...mark, points: path };
      } else if (SHAPES.includes(mark.kind)) {
        active.mark = { ...mark, points: [active.from, p] };
      } else {
        const far = Math.hypot(p.x - active.from.x, p.y - active.from.y) > 2;
        active.mark = { ...mark, boxes: !far ? [] : active.onText ? selectWords(view.words, active.from, p) : [boxOf(active.from, p)] };
      }
      setDraft(active.mark);
      return;
    }
    const dx = p.x - active.from.x;
    const dy = p.y - active.from.y;
    const next =
      active.corner === undefined
        ? moveMarkup(active.origin, dx, dy)
        : { ...active.origin, points: active.origin.points.map((q, i) => (i === active.corner ? p : q)) };
    onMarks(active.before.map((mark) => (mark.id === active.origin.id ? next : mark)));
  };

  const onUp = () => {
    const active = drag.current;
    drag.current = null;
    setDraft(null);
    if (active?.kind === "new" && markupReady(active.mark)) {
      commit([...marks, active.mark]);
      // Stays ready for the next stroke, so only text marks offer a comment straight away.
      if (TEXT_MARKS.includes(active.mark.kind)) setSelectedId(active.mark.id);
    }
    if (active?.kind === "move" && marks !== active.before) remember(active.before);
  };

  const pick = (next: Tool) => {
    deselect();
    setTool(next);
  };
  const visible = marks.filter((mark) => mark.pageIndex === pageIndex);
  const typing = selected?.kind === "text" || selected?.kind === "note";
  const sized = activeKind !== "select" && activeKind !== "note" && !TEXT_MARKS.includes(activeKind);

  return (
    <div className="space-y-3">
      <div className="z-20 space-y-2 rounded-2xl bg-card p-2 ring-1 ring-ink/8 md:sticky md:top-20">
        <div role="toolbar" aria-label="Marking tools" className="flex flex-wrap items-center gap-1">
          {TOOLS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={tool === id}
              disabled={disabled}
              onClick={() => pick(id)}
              className={cn(
                "pressable inline-flex size-10 items-center justify-center rounded-xl transition-colors",
                tool === id ? "bg-signal/12 text-signal-ink" : "text-ink/70 hover:bg-ink/[0.05] hover:text-ink",
              )}
            >
              <Icon className="size-5" aria-hidden />
            </button>
          ))}
          <span className="ml-auto flex gap-1">
            <Button type="button" variant="ghost" className="size-10 p-0" aria-label="Undo" title="Undo" disabled={disabled || !steps.undo} onClick={undo}>
              <Undo2 />
            </Button>
            <Button type="button" variant="ghost" className="size-10 p-0" aria-label="Redo" title="Redo" disabled={disabled || !steps.redo} onClick={redo}>
              <Redo2 />
            </Button>
            <Button type="button" variant="ghost" className="size-10 p-0" aria-label="Delete mark" title="Delete mark" disabled={disabled || !selected} onClick={remove}>
              <Trash2 />
            </Button>
          </span>
        </div>
        {activeKind !== "select" ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-ink/8 px-1 pt-2">
            <div role="group" aria-label="Colour" className="flex gap-1.5">
              {COLORS.map(({ hex, name }) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={name}
                  title={name}
                  aria-pressed={color === hex}
                  disabled={disabled}
                  className={cn("size-8 rounded-full border border-ink/15 sm:size-7", color === hex && "ring-2 ring-signal ring-offset-2 ring-offset-card")}
                  style={{ background: hex }}
                  onClick={() => {
                    if (forText(activeKind)) setTextColor(hex);
                    else setLineColor(hex);
                    if (selected) commit(marks.map((mark) => (mark.id === selected.id ? { ...mark, color: hex } : mark)));
                  }}
                />
              ))}
            </div>
            {sized ? (
              <div role="group" aria-label="Size" className="flex gap-1">
                {SIZES.map((item, index) => {
                  const value = activeKind === "text" ? item.text : item.width;
                  const on = selected ? selected.size === value : size === index;
                  return (
                    <button
                      key={item.label}
                      type="button"
                      aria-pressed={on}
                      disabled={disabled}
                      className={cn("h-8 rounded-full px-3 text-sm font-medium", on ? "bg-ink/[0.08] text-ink" : "text-ink/60 hover:text-ink")}
                      onClick={() => {
                        setSize(index);
                        if (selected) commit(marks.map((mark) => (mark.id === selected.id ? { ...mark, size: value } : mark)));
                      }}
                    >
                      {activeKind === "text" ? ["Small", "Medium", "Large"][index] : item.label}
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}
        {selected ? (
          <textarea
            key={selected.id}
            autoFocus={typing}
            rows={selected.kind === "text" ? 2 : 1}
            value={selected.text}
            disabled={disabled}
            aria-label={selected.kind === "text" ? "Words on the page" : "Comment"}
            placeholder={selected.kind === "text" ? "Type the words…" : selected.kind === "note" ? "Type your note…" : "Add a comment (optional)"}
            onChange={(event) => change({ text: event.target.value })}
            className="block w-full resize-y rounded-xl bg-ink/[0.04] px-3 py-2 text-base text-ink outline-none placeholder:text-ink/50 focus-visible:ring-2 focus-visible:ring-signal sm:text-sm"
          />
        ) : (
          <p className="px-1 text-sm text-muted-foreground">{TOOLS.find((item) => item.id === tool)?.hint}</p>
        )}
      </div>

      <div className="flex flex-col gap-3 lg:flex-row">
        <PageStrip
          file={file}
          pageCount={pageCount}
          current={pageIndex}
          badges={badges}
          disabled={disabled}
          onSelect={(index) => {
            deselect();
            setPageIndex(index);
          }}
        />
        <div className="relative min-w-0 flex-1 self-start overflow-hidden rounded-xl border border-ink/10 bg-card shadow-[0_12px_28px_-22px_rgba(20,22,28,0.45)]">
          {view ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={view.url} alt={`Page ${pageIndex + 1}`} className="block w-full select-none" draggable={false} />
              <svg
                ref={svgRef}
                viewBox={`0 0 ${view.width} ${view.height}`}
                className={cn("absolute inset-0 size-full select-none", tool === "select" ? "touch-pan-y" : "cursor-crosshair touch-none")}
                // Lets a highlight darken the page as ink does, instead of covering the words.
                style={{ mixBlendMode: "multiply" }}
                onPointerDown={onDown}
                onPointerMove={onMove}
                onPointerUp={onUp}
                onPointerCancel={onUp}
              >
                {visible.map((mark) => (
                  <g
                    key={mark.id}
                    role="button"
                    aria-label={`${TOOLS.find((item) => item.id === mark.kind)?.label}${mark.text ? `: ${mark.text}` : ""}`}
                    className={cn((tool === "select" || mark.id === selectedId) && !disabled && "cursor-move touch-none")}
                    onPointerDown={(event) => startMove(event, mark)}
                  >
                    <MarkShape mark={mark} />
                  </g>
                ))}
                {draft ? <MarkShape mark={draft} /> : null}
                {selected && selected.pageIndex === pageIndex ? (
                  <Selection mark={selected} onCorner={(event, corner) => startMove(event, selected, corner)} />
                ) : null}
              </svg>
            </>
          ) : (
            <div className="flex aspect-[3/4] items-center justify-center text-sm text-muted-foreground">Reading the page…</div>
          )}
        </div>
      </div>
    </div>
  );
}

function Selection({ mark, onCorner }: { mark: Markup; onCorner: (event: React.PointerEvent, corner: number) => void }) {
  const b = markupBounds(mark);
  const pad = 4 + (SHAPES.includes(mark.kind) || mark.kind === "pen" ? mark.size / 2 : 0);
  return (
    <>
      <rect
        x={b.x - pad} y={b.y - pad} width={b.w + pad * 2} height={b.h + pad * 2} rx={3}
        fill="none" strokeWidth={1.2} strokeDasharray="4 3" className="pointer-events-none stroke-signal"
      />
      {SHAPES.includes(mark.kind)
        ? mark.points.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r={6} strokeWidth={2} className="cursor-grab touch-none fill-card stroke-signal" onPointerDown={(event) => onCorner(event, i)} />
          ))
        : null}
    </>
  );
}

/** One mark as it will look in the saved file. */
function MarkShape({ mark }: { mark: Markup }) {
  const stroke = { fill: "none", stroke: mark.color, strokeWidth: mark.size, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  // A wide invisible line makes thin strokes easy to grab.
  const grab = { fill: "none", stroke: "transparent", strokeWidth: Math.max(14, mark.size + 8), pointerEvents: "stroke" } as const;
  switch (mark.kind) {
    case "highlight":
      return mark.boxes.map((b, i) => <rect key={i} x={b.x} y={b.y} width={b.w} height={b.h} fill={mark.color} />);
    case "underline":
    case "strike":
      return mark.boxes.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={b.y} width={b.w} height={b.h} fill="transparent" />
          <rect x={b.x} y={b.y + b.h * (mark.kind === "underline" ? 0.96 : 0.58)} width={b.w} height={Math.max(0.8, b.h * 0.07)} fill={mark.color} />
        </g>
      ));
    case "pen": {
      const d = penPath(mark.points);
      return (
        <>
          <path d={d} {...stroke} />
          <path d={d} {...grab} />
        </>
      );
    }
    case "line":
    case "arrow": {
      const [a, b] = mark.points;
      if (!a || !b) return null;
      const [p, q] = arrowHead(a, b, mark.size);
      const d = `M${a.x} ${a.y}L${b.x} ${b.y}${mark.kind === "arrow" ? `M${p.x} ${p.y}L${b.x} ${b.y}L${q.x} ${q.y}` : ""}`;
      return (
        <>
          <path d={d} {...stroke} />
          <path d={d} {...grab} />
        </>
      );
    }
    case "rect":
    case "ellipse": {
      const [p, q] = mark.points;
      if (!p || !q) return null;
      const b = boxOf(p, q);
      if (mark.kind === "rect") {
        return (
          <>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} {...stroke} />
            <rect x={b.x} y={b.y} width={b.w} height={b.h} {...grab} />
          </>
        );
      }
      const e = { cx: b.x + b.w / 2, cy: b.y + b.h / 2, rx: b.w / 2, ry: b.h / 2 };
      return (
        <>
          <ellipse {...e} {...stroke} />
          <ellipse {...e} {...grab} />
        </>
      );
    }
    case "note":
      return (
        <g transform={`translate(${mark.points[0].x} ${mark.points[0].y})`}>
          <path d="M1 15V1h18v14H9l-4 4v-4z" fill={mark.color} stroke="#333" strokeWidth={0.8} strokeLinejoin="round" />
          <path d="M5 5h10M5 8h10M5 11h6" stroke="#333" strokeWidth={1} />
        </g>
      );
    case "text": {
      const b = markupBounds(mark);
      return (
        <>
          <rect x={b.x} y={b.y} width={Math.max(b.w, mark.size)} height={b.h} fill="transparent" />
          <text x={b.x} y={b.y} fill={mark.color} fontSize={mark.size} fontFamily="Helvetica, Arial, sans-serif" xmlSpace="preserve">
            {mark.text.split("\n").map((line, i) => (
              <tspan key={i} x={b.x} y={b.y + mark.size * (0.95 + i * TEXT_LINE)}>
                {line || " "}
              </tspan>
            ))}
          </text>
        </>
      );
    }
  }
}

function penPath(points: Point[]): string {
  const first = points[0];
  if (!first) return "";
  if (points.length < 3) return `M${first.x} ${first.y}L${points[points.length - 1].x} ${points[points.length - 1].y}`;
  let d = `M${first.x} ${first.y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const [p, q] = [points[i], points[i + 1]];
    const mid = `${(p.x + q.x) / 2} ${(p.y + q.y) / 2}`;
    d += i ? `Q${p.x} ${p.y} ${mid}` : `L${mid}`;
  }
  const last = points[points.length - 1];
  return `${d}L${last.x} ${last.y}`;
}
