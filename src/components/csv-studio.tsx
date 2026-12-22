"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, Download, FileSpreadsheet, Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  exportTable,
  maxBytes,
  parseTable,
  removeDuplicates,
  visibleRows,
  type Sort,
  type Table,
} from "@/lib/csv-studio/csv";
import { takeHandoff } from "@/lib/handoff";
import { downloadBlob } from "@/lib/utils";

const selectStyle = "h-9 rounded-lg border border-input bg-card px-2 text-sm";
const textStyle =
  "w-full rounded-xl border border-input bg-background p-3 font-mono text-sm focus:outline-primary";

export function CsvStudio() {
  const picker = useRef<HTMLInputElement>(null);
  const [document, setDocument] = useState<{ name: string; table: Table } | null>(null);
  const [paste, setPaste] = useState("");
  const [delimiter, setDelimiter] = useState("");
  const [header, setHeader] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function open(source: File | string, separator: string, hasHeader: boolean) {
    setBusy(true);
    setError("");
    try {
      const file = typeof source !== "string";
      if (file && source.size > maxBytes) throw new Error("Choose a file up to 10 MB.");
      const name = file ? source.name : "Pasted table";
      const text = file ? await source.text() : source;
      const table = parseTable(text, separator || (/\.tsv$/i.test(name) ? "\t" : ""), hasHeader);
      setDocument({ name, table });
      setPaste("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open the table.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    const file = takeHandoff()?.files[0];
    if (file) queueMicrotask(() => void open(file, "", true));
  }, []);

  if (document)
    return <Editor name={document.name} initial={document.table} close={() => setDocument(null)} />;

  return (
    <fieldset disabled={busy} className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label>
          Delimiter{" "}
          <select className={selectStyle} value={delimiter} onChange={(e) => setDelimiter(e.target.value)}>
            <option value="">Auto-detect</option>
            <option value=",">Comma</option>
            <option value={"\t"}>Tab</option>
            <option value=";">Semicolon</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={header} onChange={(e) => setHeader(e.target.checked)} />
          First row contains headers
        </label>
      </div>
      <div
        className="flex flex-col items-center gap-3 rounded-xl border-2 border-dashed bg-muted/30 p-7 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          const file = e.dataTransfer.files[0];
          if (file && !busy) void open(file, delimiter, header);
        }}
      >
        <FileSpreadsheet className="size-9 text-signal-ink" />
        <Button size="lg" onClick={() => picker.current?.click()}>
          {busy ? "Opening…" : "Choose CSV or TSV"}
        </Button>
        <input
          ref={picker}
          hidden
          type="file"
          accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void open(file, delimiter, header);
            e.target.value = "";
          }}
        />
        <p className="text-sm text-muted-foreground">Or drop a file here · Up to 10 MB</p>
      </div>
      <label className="block space-y-2 text-sm font-medium">
        <span>Paste a table</span>
        <textarea
          className={textStyle}
          rows={5}
          spellCheck={false}
          value={paste}
          placeholder={"City,Population\nParis,2100000\nTokyo,14000000"}
          onChange={(e) => setPaste(e.target.value)}
        />
      </label>
      <Button variant="outline" disabled={!paste.trim()} onClick={() => open(paste, delimiter, header)}>
        Open pasted data
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function Editor({ name, initial, close }: { name: string; initial: Table; close: () => void }) {
  const [table, setTable] = useState(initial);
  const [previous, setPrevious] = useState<Table | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<Sort | null>(null);
  const [page, setPage] = useState(0);
  const [matchesOnly, setMatchesOnly] = useState(false);
  const [format, setFormat] = useState<"csv" | "tsv" | "json" | "xlsx">("csv");
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [cell, setCell] = useState({ row: 0, column: 0, value: "" });
  const { rows, headers } = table;
  const indexes = useMemo(() => visibleRows(rows, search, sort), [rows, search, sort]);
  const pageSize = Math.min(50, Math.floor(1500 / headers.length));
  const pages = Math.max(1, Math.ceil(indexes.length / pageSize));
  const current = Math.min(page, pages - 1);

  function change(next: Table, status: string) {
    setPrevious(table);
    setTable(next);
    setMessage(status);
  }

  function clean(next: string[][]) {
    const count = rows.length - next.length;
    if (count) change({ headers, rows: next }, `Removed ${count} row${count === 1 ? "" : "s"}.`);
    else setMessage("No rows to remove.");
  }

  function saveCell() {
    const next = rows.slice();
    next[cell.row] = [...next[cell.row]];
    next[cell.row][cell.column] = cell.value;
    change({ headers, rows: next }, "Cell saved.");
    dialog.current?.close();
  }

  async function download() {
    const selected = search && !matchesOnly ? visibleRows(rows, "", sort) : indexes;
    try {
      const data = selected.map(i => rows[i]);
      if (format === "xlsx") {
        const { workbook } = await import("@/lib/data-convert/to-excel");
        downloadBlob(workbook([headers, ...data]), name.replace(/\.[^.]+$/, "") + "-edited.xlsx");
        setMessage("");
        return;
      }
      const content = exportTable({ headers, rows: data }, format);
      const type = { csv: "text/csv", tsv: "text/tab-separated-values", json: "application/json" }[format];
      downloadBlob(
        new Blob([content], { type: type + ";charset=utf-8" }),
        name.replace(/\.[^.]+$/, "") + "-edited." + format,
      );
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Download failed.");
    }
  }

  return (
    <div className="min-w-0 space-y-4 rounded-2xl border bg-card p-4 text-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{name}</p>
          <p className="text-muted-foreground">
            {rows.length.toLocaleString()} rows · {headers.length} columns
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={() => {
            if (initial === table || window.confirm("Close this table and discard edits?")) close();
          }}
        >
          Open another table
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          className="min-w-36 flex-1"
          type="search"
          aria-label="Search all columns"
          placeholder="Search all columns"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(0);
          }}
        />
        <Button
          variant="outline"
          onClick={() =>
            change(
              {
                headers: headers.map((s) => s.trim()),
                rows: rows.map((row) => row.map((s) => s.trim())),
              },
              "Trimmed spaces across the table.",
            )
          }
        >
          Trim spaces
        </Button>
        <Button variant="outline" onClick={() => clean(removeDuplicates(rows))}>
          Remove duplicates
        </Button>
        <Button variant="outline" onClick={() => clean(rows.filter((row) => row.some((s) => s.trim())))}>
          Remove empty rows
        </Button>
        <Button
          variant="ghost"
          disabled={!previous}
          onClick={() => {
            if (previous) setTable(previous);
            setPrevious(null);
            setMessage("Undid the last change.");
          }}
        >
          <Undo2 /> Undo
        </Button>
      </div>
      <p className="text-muted-foreground">
        Select a cell to edit or a heading to sort. Cleanup applies to all rows.
      </p>
      <div className="max-h-[52vh] overflow-auto rounded-xl border">
        <table className="w-full border-collapse text-left">
          <thead className="sticky top-0 bg-muted">
            <tr>
              <th className="px-3 text-muted-foreground">#</th>
              {headers.map((heading, column) => {
                const active = sort?.column === column;
                const Icon = active ? (sort.descending ? ArrowDown : ArrowUp) : ArrowUpDown;
                return (
                  <th
                    key={column}
                    aria-sort={active ? (sort.descending ? "descending" : "ascending") : "none"}
                  >
                    <button
                      className="flex w-full items-center justify-between gap-3 px-3 py-2 hover:bg-ink/5"
                      onClick={() => {
                        setSort(active && sort.descending ? null : { column, descending: active });
                        setPage(0);
                      }}
                    >
                      <span className="max-w-64 truncate">{heading || `Column ${column + 1}`}</span>
                      <Icon className="size-4 shrink-0" />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {indexes.slice(current * pageSize, (current + 1) * pageSize).map((row) => (
              <tr key={row} className="border-t">
                <th className="px-3 font-normal text-muted-foreground">{row + 1}</th>
                {rows[row].map((value, column) => (
                  <td key={column} className="border-l">
                    <button
                      className="block h-10 w-full min-w-28 max-w-72 truncate px-3 text-left whitespace-pre hover:bg-muted focus:outline-primary"
                      title={value}
                      aria-label={`Edit row ${row + 1}, ${headers[column] || column + 1}: ${value}`}
                      onClick={() => {
                        setCell({ row, column, value });
                        dialog.current?.showModal();
                      }}
                    >
                      {value}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!indexes.length && (
          <p className="p-5 text-center text-muted-foreground">
            {search ? "No matching rows." : "No data rows."}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="status">{message || (search ? `${indexes.length} matching rows` : "")}</span>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <Button variant="outline" disabled={!current} onClick={() => setPage(current - 1)}>
              Previous
            </Button>
            {current + 1} / {pages}
            <Button variant="outline" disabled={current === pages - 1} onClick={() => setPage(current + 1)}>
              Next
            </Button>
          </div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {search && (
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={matchesOnly} onChange={(e) => setMatchesOnly(e.target.checked)} />
            Only matching rows ({indexes.length})
          </label>
        )}
        <select
          className={selectStyle}
          aria-label="Download format"
          value={format}
          onChange={(e) => setFormat(e.target.value as typeof format)}
        >
          <option value="csv">CSV</option>
          <option value="tsv">TSV</option>
          <option value="json">JSON</option>
          <option value="xlsx">Excel (.xlsx)</option>
        </select>
        <Button size="lg" onClick={download}>
          <Download /> Download {format.toUpperCase()}
        </Button>
      </div>
      <dialog
        ref={dialog}
        className="fixed inset-0 m-auto w-md max-w-[90vw] rounded-2xl bg-card p-5 text-foreground backdrop:bg-black/40"
        aria-label="Edit cell"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveCell();
          }}
          className="space-y-3"
        >
          <label className="block space-y-2">
            <span className="block truncate font-medium">
              Row {cell.row + 1} · {headers[cell.column] || `Column ${cell.column + 1}`}
            </span>
            <textarea
              rows={4}
              className={textStyle}
              value={cell.value}
              onChange={(e) => setCell({ ...cell, value: e.target.value })}
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => dialog.current?.close()}>
              Cancel
            </Button>
            <Button type="submit">Save cell</Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
