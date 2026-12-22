"use client";

import { useState } from "react";

import { cn } from "@/lib/utils";

const ACTIONS = [
  { key: "sign", label: "Sign", result: "Signed" },
  { key: "edit", label: "Edit", result: "Rent changed to ₹17,000" },
  { key: "shrink", label: "Compress", result: "4.2 MB is now 610 KB" },
  { key: "join", label: "Merge", result: "3 files, now one PDF" },
] as const;
type Action = (typeof ACTIONS)[number]["key"];

const sheet = "absolute top-5 left-1/2 h-80 w-[min(88%,22rem)] -translate-x-1/2 rounded-[3px] bg-white transition-[transform,opacity,left] duration-500 ease-out motion-reduce:transition-none";

/** A sample agreement to try the main jobs on. It is a drawing: the real work starts with the person's own file. */
export function LiveSheet() {
  const [action, setAction] = useState<Action>("sign");

  return (
    <div className="relative flex h-[21.75rem] flex-col overflow-hidden">
      <div role="group" aria-label="Try it on a sample agreement" className="relative z-10 flex justify-center gap-0.5 px-2 pt-4">
        {ACTIONS.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={item.key === action}
            onClick={() => setAction(item.key)}
            className="pressable h-10 rounded-full px-3.5 text-sm font-semibold text-ink hover:bg-white/40 aria-pressed:bg-white aria-pressed:hover:bg-white aria-pressed:text-ink aria-pressed:shadow-[0_1px_3px_rgb(31_29_38/.18)]"
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="relative min-h-0 flex-1" aria-hidden>
        {["left-[calc(50%+.75rem)] rotate-[4deg]", "left-[calc(50%-.75rem)] -rotate-[5deg]"].map((place) => (
          <div key={place} className={cn(sheet, "shadow-[0_10px_30px_-14px_rgb(31_29_38/.45)]", action === "join" ? place : "opacity-0")} />
        ))}
        <div
          className={cn(
            sheet,
            "px-6 pt-5 text-[13px] leading-[1.65] text-muted-foreground shadow-[0_1px_2px_rgb(31_29_38/.12),0_16px_36px_-18px_rgb(31_29_38/.5)] sm:px-8",
            action === "shrink" && "scale-[0.8]",
            action === "join" && "-rotate-1",
          )}
        >
          <p className="font-display text-lg leading-tight font-bold text-ink">Rental agreement</p>
          <p className="mt-2">
            Asha Rao lets the flat at 14 Lake Road to Dev Mehta for eleven months. The rent is{" "}
            <span className={cn("font-semibold text-ink", action === "edit" && "rounded-[2px] bg-banner ring-2 ring-signal")}>
              {action === "edit" ? "₹17,000" : "₹18,500"}
            </span>{" "}
            a month.
          </p>
          <div className="mt-3 w-36">
            <svg viewBox="0 0 160 54" className="block w-full overflow-visible">
              <path
                d="M8 38C14 12 30 2 30 14c0 14-22 30-14 30 12 0 18-26 26-26 6 0-6 20 2 20 7 0 10-16 16-16 5 0-3 15 4 15 8 0 8-26 16-30 6-3 4 30 12 30 7 0 8-14 14-14 5 0-1 13 5 13 10 0 20-10 36-14"
                fill="none"
                stroke="#1d4fc0"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={1}
                strokeDasharray={1}
                strokeDashoffset={action === "sign" ? 0 : 1}
                className={cn("motion-reduce:transition-none", action === "sign" ? "transition-[stroke-dashoffset] duration-900 ease-in-out" : "opacity-0")}
              />
            </svg>
            <p className="border-t border-ink/40 pt-1 text-xs">Dev Mehta, tenant</p>
          </div>
        </div>
      </div>

      <p role="status" className="absolute bottom-4 left-1/2 z-10 -translate-x-1/2 rounded-full bg-ink px-4 py-2 text-sm font-semibold whitespace-nowrap text-white">
        {ACTIONS.find((item) => item.key === action)!.result}
      </p>
    </div>
  );
}
