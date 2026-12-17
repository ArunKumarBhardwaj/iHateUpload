"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { countText } from "@/lib/word-count";

export function WordCounter() {
  const [text, setText] = useState("");
  const [selection, setSelection] = useState("");
  const sample = useDeferredValue(selection || text);
  const counts = useMemo(() => countText(sample), [sample]);
  const metrics = [
    ["Words", counts.words],
    ["Characters", counts.characters],
    ["Without spaces", counts.nonSpace],
    ["Sentences", counts.sentences],
    ["Paragraphs", counts.paragraphs],
    ["Reading time", counts.words > 0 && counts.words < 200 ? "<1 min" : Math.ceil(counts.words / 200) + " min"],
  ];

  function edit(value: string) {
    setSelection("");
    setText(value);
  }

  return (
    <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6" aria-live="polite">
        {metrics.map(([label, value]) => (
          <div key={label} className="flex flex-col-reverse rounded-xl bg-muted p-3">
            <dt className="text-sm text-muted-foreground">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center justify-between">
        <label htmlFor="counter-text" className="font-medium">{selection ? "Counting selection" : "Your text"}</label>
        <Button variant="outline" disabled={!text} onClick={() => edit("")}>Clear</Button>
      </div>
      <textarea id="counter-text" className="block min-h-72 w-full resize-y rounded-xl border bg-background p-4 leading-relaxed"
        placeholder="Type or paste your text here…" value={text} onChange={event => edit(event.target.value)}
        onSelect={event => {
          const field = event.currentTarget;
          setSelection(field.value.slice(field.selectionStart, field.selectionEnd));
        }} />
      <p className="text-sm text-muted-foreground">
        Select text to count just that passage. Reading time assumes 200 words per minute.
      </p>
    </section>
  );
}
