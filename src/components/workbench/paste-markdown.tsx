"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { pastedMarkdown } from "@/lib/doc-render/pasted";

/** For Markdown copied from a chat or a wiki, which has no file to drop. */
export function PasteMarkdown({ onFile }: { onFile: (file: File) => void }) {
  const [text, setText] = useState("");
  return (
    <div className="mx-auto mt-2 max-w-2xl space-y-3 px-4 pb-4 text-left">
      <label className="block space-y-2 text-sm font-medium text-ink">
        <span>Or paste Markdown</span>
        <textarea
          rows={5}
          spellCheck={false}
          value={text}
          placeholder={"# Title\n\n- First point\n- Second point"}
          onChange={(e) => setText(e.target.value)}
          className="w-full rounded-xl border border-ink/15 bg-card px-3 py-2 font-mono text-base text-ink outline-none focus-visible:ring-2 focus-visible:ring-signal sm:text-sm"
        />
      </label>
      <Button type="button" variant="outline" disabled={!text.trim()} onClick={() => onFile(pastedMarkdown(text))}>
        Use this text
      </Button>
    </div>
  );
}
