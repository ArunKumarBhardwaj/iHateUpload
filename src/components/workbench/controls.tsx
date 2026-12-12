"use client";

import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** The small settings controls the newer tool panels share. */

export function Choice<T extends string | number>({
  label,
  value,
  items,
  disabled,
  onPick,
}: {
  label: string;
  value: T;
  items: readonly (readonly [T, string])[];
  disabled: boolean;
  onPick: (value: T) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-2" role="group" aria-labelledby={id}>
      <p id={id} className="text-sm font-medium text-ink">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {items.map(([item, title]) => (
          <Button
            key={item}
            type="button"
            size="sm"
            className="h-10 sm:h-7"
            variant={value === item ? "default" : "outline"}
            aria-pressed={value === item}
            disabled={disabled}
            onClick={() => onPick(item)}
          >
            {title}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** Holds what is being typed, so "1" on the way to "1080" is not corrected mid-word. */
export function NumberField({
  label,
  value,
  min,
  max,
  whole = false,
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  whole?: boolean;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const read = (text: string) => {
    const n = Number(text);
    if (text.trim() === "" || !Number.isFinite(n)) return null;
    return whole ? Math.round(n) : n;
  };
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <Input
        id={id}
        type="number"
        inputMode={whole ? "numeric" : "decimal"}
        min={min}
        max={max}
        step={whole ? 1 : "any"}
        value={draft ?? value}
        disabled={disabled}
        onChange={(e) => {
          setDraft(e.target.value);
          const n = read(e.target.value);
          if (n !== null && n >= min && n <= max) onChange(n);
        }}
        onBlur={() => {
          const n = draft === null ? null : read(draft);
          if (n !== null) onChange(Math.min(max, Math.max(min, n)));
          setDraft(null);
        }}
      />
    </div>
  );
}

export function Slider({
  label,
  value,
  min,
  max,
  unit = "%",
  disabled,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  disabled: boolean;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between text-sm">
        <label htmlFor={id} className="font-medium text-ink">
          {label}
        </label>
        <span className="text-muted-foreground tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <input
        id={id}
        type="range"
        className="h-10 w-full accent-[var(--signal)] sm:h-7"
        min={min}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

export function CheckRow({
  label,
  note,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  note?: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-2 text-sm text-ink">
      <input
        type="checkbox"
        className="mt-0.5 size-4 accent-[var(--signal)]"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        {label}
        {note ? <span className="block text-xs text-muted-foreground">{note}</span> : null}
      </span>
    </label>
  );
}

export function ColourField({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex items-center gap-3 text-sm font-medium text-ink">
      <input
        type="color"
        className="h-10 w-12 cursor-pointer rounded-lg border border-ink/15 bg-card p-1 sm:h-8"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      />
      {label}
    </label>
  );
}
