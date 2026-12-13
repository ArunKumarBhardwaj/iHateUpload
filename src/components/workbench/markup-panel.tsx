"use client";

import { useId } from "react";

import { Input } from "@/components/ui/input";
import { Choice } from "@/components/workbench/controls";
import { markupReady, type MarkupOptions } from "@/lib/markup/model";

export function MarkupPanel({ options, onOptions, disabled }: { options: MarkupOptions; onOptions: (next: MarkupOptions) => void; disabled: boolean }) {
  const id = useId();
  const marks = options.marks.filter(markupReady);
  const notes = marks.filter((mark) => mark.kind !== "text" && mark.text.trim()).length;
  const flat = options.output === "flat";
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {marks.length === 0
          ? "No marks yet."
          : `${marks.length} mark${marks.length === 1 ? "" : "s"}${notes ? `, ${notes} with a comment` : ""}.`}
      </p>
      <Choice
        label="Save marks as"
        value={options.output}
        items={[["comments", "Comments"], ["flat", "Fixed on the page"]]}
        disabled={disabled}
        onPick={(output) => onOptions({ ...options, output })}
      />
      <p className="text-sm text-muted-foreground">
        {flat
          ? `The marks become part of the page and cannot be clicked away.${notes ? ` The text of your ${notes === 1 ? "comment is" : `${notes} comments is`} left out.` : ""}`
          : "Acrobat, Preview and other readers can show, change and reply to them."}
      </p>
      {flat ? null : (
        <div className="space-y-2">
          <label htmlFor={id} className="text-sm font-medium text-ink">Your name (optional)</label>
          <Input id={id} value={options.author} disabled={disabled} autoComplete="off" placeholder="Shown on each comment" className="h-10" onChange={(event) => onOptions({ ...options, author: event.target.value })} />
        </div>
      )}
    </div>
  );
}
