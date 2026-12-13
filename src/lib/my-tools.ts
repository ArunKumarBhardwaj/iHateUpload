/**
 * The tools a person starred and the last few they used, kept in this browser's own storage.
 * Only tool names: never a file, its name or when it was opened.
 */
import { TOOLS, type ToolId } from "@/lib/tools";

export type MyTools = { starred: ToolId[]; recent: ToolId[] };
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const KEY = "my-tools";
const RECENT = 8;
export const NONE: MyTools = { starred: [], recent: [] };

const KNOWN = new Set<string>(TOOLS.map((tool) => tool.id));

/** Whatever is stored may be old or edited by hand, so only names of tools that exist count. */
export function parseMyTools(raw: string | null): MyTools {
  if (!raw) return NONE;
  try {
    const value = JSON.parse(raw) as Partial<Record<keyof MyTools, unknown>> | null;
    const ids = (list: unknown) => (Array.isArray(list) ? [...new Set(list.filter((id): id is ToolId => KNOWN.has(id)))] : []);
    return { starred: ids(value?.starred), recent: ids(value?.recent).slice(0, RECENT) };
  } catch {
    return NONE;
  }
}

export const withStar = (mine: MyTools, id: ToolId): MyTools => ({
  ...mine,
  starred: mine.starred.includes(id) ? mine.starred.filter((other) => other !== id) : [...mine.starred, id],
});

export const withUse = (mine: MyTools, id: ToolId): MyTools => ({
  ...mine,
  recent: [id, ...mine.recent.filter((other) => other !== id)].slice(0, RECENT),
});

const listeners = new Set<() => void>();
/** For when storage is blocked: the list then lasts as long as the page. */
let memory: string | null = null;

function read(store: () => Store): string | null {
  try {
    return store().getItem(KEY);
  } catch {
    return memory;
  }
}

const browser = () => window.localStorage;

export function change(update: (mine: MyTools) => MyTools, store: () => Store = browser): void {
  const next = update(parseMyTools(read(store)));
  const empty = !next.starred.length && !next.recent.length;
  memory = empty ? null : JSON.stringify(next);
  try {
    if (memory === null) store().removeItem(KEY);
    else store().setItem(KEY, memory);
  } catch {
    /* private windows and full disks: keep it in memory */
  }
  for (const listener of listeners) listener();
}

export function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  // Another tab changed it.
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

let last: { raw: string | null; value: MyTools } = { raw: null, value: NONE };

/** The same object until something changes, which is what React asks of a store. */
export function snapshot(): MyTools {
  const raw = read(browser);
  if (raw !== last.raw) last = { raw, value: parseMyTools(raw) };
  return last.value;
}
