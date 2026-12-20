"use client";

import { CheckRow, Choice, NumberField } from "@/components/workbench/controls";
import { PasswordField, StrengthMeter } from "@/components/workbench/security-panels";
import { Input } from "@/components/ui/input";
import type { BookletSettings } from "@/lib/page-tools/booklet";
import type { ToolOptions } from "@/lib/tool-options";

type Of<K extends ToolOptions["kind"]> = Extract<ToolOptions, { kind: K }>;
type Props<K extends ToolOptions["kind"]> = {
  options: Of<K>;
  onOptions: (next: ToolOptions) => void;
  disabled: boolean;
};

const PAPERS: [BookletSettings["paper"], string][] = [
  ["source", "Same as pages"],
  ["a4", "A4"],
  ["a3", "A3"],
  ["letter", "Letter"],
  ["legal", "Legal"],
];

export function BookletPanel({ options: o, onOptions, disabled, pageCount }: Props<"booklet"> & { pageCount: number }) {
  const sheets = Math.ceil(pageCount / 4);
  const blanks = sheets * 4 - pageCount;
  return (
    <div className="space-y-4">
      <Choice label="Paper" value={o.paper} items={PAPERS} disabled={disabled} onPick={(paper) => onOptions({ ...o, paper })} />
      <Choice
        label="Opens from"
        value={o.binding}
        items={[
          ["left", "Left (English, Hindi)"],
          ["right", "Right (Urdu, Arabic)"],
        ]}
        disabled={disabled}
        onPick={(binding) => onOptions({ ...o, binding })}
      />
      <div className="grid grid-cols-2 gap-2">
        <NumberField label="Margin (mm)" value={o.margin} min={0} max={40} disabled={disabled} onChange={(margin) => onOptions({ ...o, margin })} />
        <NumberField label="Fold gap (mm)" value={o.gutter} min={0} max={40} disabled={disabled} onChange={(gutter) => onOptions({ ...o, gutter })} />
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {pageCount > 0
          ? `${pageCount} page${pageCount === 1 ? "" : "s"} on ${sheets} sheet${sheets === 1 ? "" : "s"} of paper${blanks > 0 ? `, with ${blanks} blank at the end` : ""}. `
          : ""}
        In the print window choose both sides and flip on the short edge.
      </p>
    </div>
  );
}

const SIDES = ["top", "bottom", "left", "right"] as const;

export function MarginsPanel({ options: o, onOptions, disabled }: Props<"margins">) {
  const same = SIDES.every((side) => o[side] === o.top);
  const title = { top: "Top (mm)", bottom: "Bottom (mm)", left: "Left (mm)", right: "Right (mm)" };
  // An A4 page drawn small; the dashed line is where the old page ends up.
  const W = 120;
  const H = 170;
  const grow = o.mode === "enlarge";
  const sheetW = grow ? 210 + o.left + o.right : 210;
  const sheetH = grow ? 297 + o.top + o.bottom : 297;
  const k = Math.min(W / sheetW, H / sheetH);
  const freeW = Math.max(1, sheetW - o.left - o.right);
  const freeH = Math.max(1, sheetH - o.top - o.bottom);
  const fit = Math.min(freeW / 210, freeH / 297);
  const inner = { w: 210 * fit, h: 297 * fit };
  return (
    <div className="space-y-4">
      <div
        role="img"
        aria-label="Sketch of the page with its new margins"
        className="relative mx-auto rounded-sm bg-white shadow-sm ring-1 ring-ink/15"
        style={{ width: sheetW * k, height: sheetH * k }}
      >
        <div
          className="absolute border border-dashed border-signal bg-signal/10"
          style={{
            left: (o.left + (freeW - inner.w) / 2) * k,
            top: (o.top + (freeH - inner.h) / 2) * k,
            width: inner.w * k,
            height: inner.h * k,
          }}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        {SIDES.map((side) => (
          <NumberField key={side} label={title[side]} value={o[side]} min={0} max={200} disabled={disabled} onChange={(mm) => onOptions({ ...o, [side]: mm })} />
        ))}
      </div>
      <Choice
        label="Quick sizes"
        value={same ? o.top : -1}
        items={[
          [5, "5 mm"],
          [10, "10 mm"],
          [15, "15 mm"],
          [25, "25 mm"],
        ]}
        disabled={disabled}
        onPick={(mm) => onOptions({ ...o, top: mm, right: mm, bottom: mm, left: mm })}
      />
      <Choice
        label="How"
        value={o.mode}
        items={[
          ["enlarge", "Make the page bigger"],
          ["shrink", "Keep page size, shrink content"],
        ]}
        disabled={disabled}
        onPick={(mode) => onOptions({ ...o, mode })}
      />
      <CheckRow
        label="Swap left and right on even pages"
        note="For double-sided printing, so the wide side is always at the spine."
        checked={o.mirror}
        disabled={disabled}
        onChange={(mirror) => onOptions({ ...o, mirror })}
      />
      <div className="space-y-2">
        <label htmlFor="margin-range" className="text-sm font-medium text-ink">
          Pages
        </label>
        <Input
          id="margin-range"
          value={o.range}
          disabled={disabled}
          placeholder="All pages, or e.g. 1-3, 7"
          onChange={(e) => onOptions({ ...o, range: e.target.value })}
        />
      </div>
    </div>
  );
}

export function DeletePagesPanel({ options: o, onOptions, disabled, dropping }: Props<"delete-pages"> & { dropping: number }) {
  return (
    <div className="space-y-2">
      <label htmlFor="delete-range" className="text-sm font-medium text-ink">
        Pages to delete
      </label>
      <Input
        id="delete-range"
        value={o.range}
        disabled={disabled}
        placeholder="e.g. 2, 5-7"
        onChange={(e) => onOptions({ ...o, range: e.target.value })}
      />
      <p className="text-xs text-muted-foreground" aria-live="polite">
        {dropping > 0 && dropping === o.pageCount
          ? "That is every page. Leave at least one."
          : dropping > 0
            ? `${dropping} to delete, ${o.pageCount - dropping} will stay.`
            : "Click pages, or type their numbers."}
      </p>
    </div>
  );
}

/** A new password typed twice. */
export function NewPasswordFields({
  label,
  password,
  onPassword,
  confirmPassword,
  onConfirmPassword,
  disabled,
}: {
  label: string;
  password: string;
  onPassword: (next: string) => void;
  confirmPassword: string;
  onConfirmPassword: (next: string) => void;
  disabled: boolean;
}) {
  const mismatch = confirmPassword.length > 0 && password !== confirmPassword;
  return (
    <>
      <div className="space-y-2">
        <PasswordField id="new-password" label={label} value={password} onChange={onPassword} disabled={disabled} placeholder="Choose a password" autoComplete="new-password" />
        <StrengthMeter password={password} />
      </div>
      <PasswordField id="new-password-confirm" label="Type it again" value={confirmPassword} onChange={onConfirmPassword} disabled={disabled} placeholder="Repeat password" autoComplete="new-password" invalid={mismatch} />
      {mismatch ? <p className="text-sm text-destructive">Passwords do not match.</p> : null}
    </>
  );
}

export function PalettePanel({ options: o, onOptions, disabled }: Props<"palette">) {
  return (
    <Choice
      label="Colours"
      value={o.count}
      items={[
        [4, "4"],
        [6, "6"],
        [8, "8"],
        [10, "10"],
      ]}
      disabled={disabled}
      onPick={(count) => onOptions({ ...o, count })}
    />
  );
}

export function TracePanel({ options: o, onOptions, disabled }: Props<"trace">) {
  return (
    <Choice
      label="Colours"
      value={o.colours}
      items={[
        ["bw", "Black and white"],
        [4, "4"],
        [8, "8"],
        [16, "16"],
      ]}
      disabled={disabled}
      onPick={(colours) => onOptions({ ...o, colours })}
    />
  );
}

export function SplitCsvPanel({ options: o, onOptions, disabled }: Props<"split-csv">) {
  return (
    <div className="space-y-4">
      <Choice
        label="Rows in each file"
        value={o.rows}
        items={[
          [100, "100"],
          [500, "500"],
          [1000, "1,000"],
          [5000, "5,000"],
          [10000, "10,000"],
        ]}
        disabled={disabled}
        onPick={(rows) => onOptions({ ...o, rows })}
      />
      <NumberField label="Or type a number" value={o.rows} min={1} max={10_000_000} whole disabled={disabled} onChange={(rows) => onOptions({ ...o, rows })} />
      <p className="text-xs text-muted-foreground">The header row is added to every file and is not counted.</p>
    </div>
  );
}

export function ChecksumPanel({ options: o, onOptions, disabled }: Props<"checksum">) {
  return (
    <div className="space-y-2">
      <label htmlFor="expected-checksum" className="text-sm font-medium text-ink">
        Checksum to check against <span className="font-normal text-muted-foreground">(optional)</span>
      </label>
      <Input
        id="expected-checksum"
        value={o.expected}
        disabled={disabled}
        spellCheck={false}
        autoComplete="off"
        className="font-mono text-xs"
        placeholder="Paste the SHA-256 or MD5 from the download page"
        onChange={(e) => onOptions({ ...o, expected: e.target.value })}
      />
      <p className="text-xs text-muted-foreground">Capitals, spaces and a &quot;sha256:&quot; prefix are fine.</p>
    </div>
  );
}

export function CreateZipPanel({ options: o, onOptions, disabled }: Props<"create-zip">) {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="zip-name" className="text-sm font-medium text-ink">
          Name
        </label>
        <div className="flex items-center gap-2">
          <Input id="zip-name" value={o.name} disabled={disabled} placeholder="archive" onChange={(e) => onOptions({ ...o, name: e.target.value })} />
          <span className="text-sm text-muted-foreground">.zip</span>
        </div>
      </div>
      <Choice
        label="Compression"
        value={o.level}
        items={[
          [6, "Normal"],
          [9, "Smallest"],
          [0, "None, fastest"],
        ]}
        disabled={disabled}
        onPick={(level) => onOptions({ ...o, level })}
      />
      <p className="text-xs text-muted-foreground">
        Photos, videos and PDFs are already compressed, so a ZIP of those stays about the same size.
      </p>
    </div>
  );
}
