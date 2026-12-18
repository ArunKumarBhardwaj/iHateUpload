function safeBase(value: string) {
  return value.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").trim().replace(/^[. -]+|[. -]+$/g, "");
}

/** Reserve generated names too, so a real scan-2 cannot overwrite the second scan in a ZIP. */
export function batchBaseNames(names: string[]): string[] {
  const used = new Map<string, number>();
  return names.map(name => {
    const base = safeBase(name.replace(/\.[^.]+$/, "")) || "file";
    const key = base.toLowerCase();
    let n = used.get(key) ?? 1;
    let candidate = base;
    while (used.has(candidate.toLowerCase())) candidate = `${base}-${++n}`;
    used.set(key, n);
    used.set(candidate.toLowerCase(), 1);
    return candidate;
  });
}

export function numberedBase(prefix: string, index: number) {
  const clean = safeBase(prefix);
  return clean ? `${clean}-${String(index + 1).padStart(3, "0")}` : "";
}
