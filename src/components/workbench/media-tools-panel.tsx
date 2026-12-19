"use client";

import { useId, useState } from "react";

import { CheckRow, Choice, NumberField, Slider } from "@/components/workbench/controls";
import { Input } from "@/components/ui/input";
import {
  MAX_GIF_SECONDS,
  formatTime,
  parseTime,
  type MediaToolOptions,
  type Range,
  type SoundOut,
} from "@/lib/media-tools/settings";

function TimeField({
  label,
  value,
  empty,
  disabled,
  onChange,
}: {
  label: string;
  value: number | null;
  /** Shown when the field is empty, and what empty means. */
  empty?: string;
  disabled: boolean;
  onChange: (value: number | null) => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <Input
        id={id}
        inputMode="text"
        autoComplete="off"
        value={draft ?? (value === null ? "" : formatTime(value))}
        placeholder={empty ?? "0:00"}
        disabled={disabled}
        onChange={(e) => {
          setDraft(e.target.value);
          const read = parseTime(e.target.value);
          if (read !== null) onChange(read);
          else if (e.target.value.trim() === "") onChange(empty ? null : 0);
        }}
        onBlur={() => setDraft(null)}
      />
    </div>
  );
}

function RangeFields({ value, disabled, onChange }: { value: Range; disabled: boolean; onChange: (next: Range) => void }) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-3">
        <TimeField
          label="Start"
          value={value.start}
          disabled={disabled}
          onChange={(start) => onChange({ start: start ?? 0, end: value.end })}
        />
        <TimeField
          label="End"
          value={value.end}
          empty="To the end"
          disabled={disabled}
          onChange={(end) => onChange({ start: value.start, end })}
        />
      </div>
      {value.end !== null && value.end <= value.start ? (
        <p className="text-sm text-destructive">The end has to come after the start.</p>
      ) : (
        <p className="text-xs text-muted-foreground">Minutes and seconds, like 1:30.</p>
      )}
    </div>
  );
}

function Fades({
  value,
  disabled,
  onChange,
}: {
  value: { fadeIn: number; fadeOut: number };
  disabled: boolean;
  onChange: (next: { fadeIn: number; fadeOut: number }) => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <NumberField
        label="Fade in (s)"
        value={value.fadeIn}
        min={0}
        max={10}
        disabled={disabled}
        onChange={(fadeIn) => onChange({ ...value, fadeIn })}
      />
      <NumberField
        label="Fade out (s)"
        value={value.fadeOut}
        min={0}
        max={10}
        disabled={disabled}
        onChange={(fadeOut) => onChange({ ...value, fadeOut })}
      />
    </div>
  );
}

function SaveAs({ value, disabled, onChange }: { value: SoundOut; disabled: boolean; onChange: (next: SoundOut) => void }) {
  return (
    <>
      <Choice
        label="Save as"
        value={value.format}
        items={[
          ["mp3", "MP3"],
          ["m4a", "M4A"],
          ["wav", "WAV"],
        ]}
        disabled={disabled}
        onPick={(format) => onChange({ format, kbps: value.kbps })}
      />
      {value.format !== "wav" ? (
        <Choice
          label="Quality (kbps)"
          value={value.kbps}
          items={[
            [96, "96 speech"],
            [128, "128"],
            [192, "192"],
            [320, "320 best"],
          ]}
          disabled={disabled}
          onPick={(kbps) => onChange({ format: value.format, kbps })}
        />
      ) : null}
    </>
  );
}

const SPEEDS = [
  [0.5, "0.5×"],
  [0.75, "0.75×"],
  [1.25, "1.25×"],
  [1.5, "1.5×"],
  [2, "2×"],
] as const;

export function MediaToolsPanel({
  options: o,
  onOptions,
  disabled,
}: {
  options: MediaToolOptions;
  onOptions: (next: MediaToolOptions) => void;
  disabled: boolean;
}) {
  switch (o.kind) {
    case "video-trim":
      return (
        <div className="space-y-4">
          <RangeFields value={o} disabled={disabled} onChange={(range) => onOptions({ ...o, ...range })} />
          <Choice
            label="Cut"
            value={o.exact ? "exact" : "fast"}
            items={[
              ["exact", "Exact"],
              ["fast", "Fast, no quality loss"],
            ]}
            disabled={disabled}
            onPick={(cut) => onOptions({ ...o, exact: cut === "exact" })}
          />
          <p className="text-xs text-muted-foreground">
            {o.exact
              ? "Starts and ends exactly where you marked. Saves an MP4."
              : "Copies the video as it is. It may start a few seconds before your mark."}
          </p>
        </div>
      );

    case "video-compress":
      return (
        <div className="space-y-4">
          <Choice
            label="How small"
            value={o.level}
            items={[
              ["light", "Best quality"],
              ["balanced", "Balanced"],
              ["small", "Smallest"],
            ]}
            disabled={disabled}
            onPick={(level) => onOptions({ ...o, level })}
          />
          <Choice
            label="Largest size"
            value={o.maxSide}
            items={[
              [0, "Keep"],
              [1080, "1080p"],
              [720, "720p"],
              [480, "480p"],
            ]}
            disabled={disabled}
            onPick={(maxSide) => onOptions({ ...o, maxSide })}
          />
        </div>
      );

    case "video-convert":
      return (
        <Choice
          label="Save as"
          value={o.format}
          items={[
            ["mp4", "MP4"],
            ["webm", "WebM"],
          ]}
          disabled={disabled}
          onPick={(format) => onOptions({ ...o, format })}
        />
      );

    case "video-crop":
      return (
        <div className="space-y-4">
          <Choice
            label="Shape"
            value={o.ratio}
            items={[
              ["1:1", "1:1 square"],
              ["9:16", "9:16 Reels"],
              ["4:5", "4:5 post"],
              ["16:9", "16:9 wide"],
              ["4:3", "4:3"],
            ]}
            disabled={disabled}
            onPick={(ratio) => onOptions({ ...o, ratio })}
          />
          <Slider label="Left to right" value={o.x} min={0} max={100} disabled={disabled} onChange={(x) => onOptions({ ...o, x })} />
          <Slider label="Top to bottom" value={o.y} min={0} max={100} disabled={disabled} onChange={(y) => onOptions({ ...o, y })} />
        </div>
      );

    case "video-resize":
      return (
        <Choice
          label="New size"
          value={o.side}
          items={[
            [1080, "1080p"],
            [720, "720p"],
            [480, "480p"],
            [360, "360p"],
          ]}
          disabled={disabled}
          onPick={(side) => onOptions({ ...o, side })}
        />
      );

    case "video-rotate":
      return (
        <div className="space-y-4">
          <Choice
            label="Turn"
            value={o.degrees}
            items={[
              [0, "None"],
              [90, "Right"],
              [270, "Left"],
              [180, "Upside down"],
            ]}
            disabled={disabled}
            onPick={(degrees) => onOptions({ ...o, degrees })}
          />
          <CheckRow
            label="Mirror left and right"
            checked={o.mirror}
            disabled={disabled}
            onChange={(mirror) => onOptions({ ...o, mirror })}
          />
        </div>
      );

    case "video-speed":
      return (
        <div className="space-y-4">
          <Choice label="Speed" value={o.speed} items={SPEEDS} disabled={disabled} onPick={(speed) => onOptions({ ...o, speed })} />
          <NumberField
            label="Or type a speed (0.25 to 4)"
            value={o.speed}
            min={0.25}
            max={4}
            disabled={disabled}
            onChange={(speed) => onOptions({ ...o, speed })}
          />
          <RangeFields value={o} disabled={disabled} onChange={(range) => onOptions({ ...o, ...range })} />
        </div>
      );

    case "video-gif":
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <TimeField
              label="Start"
              value={o.start}
              disabled={disabled}
              onChange={(start) => onOptions({ ...o, start: start ?? 0 })}
            />
            <NumberField
              label="Seconds"
              value={o.length}
              min={0.5}
              max={MAX_GIF_SECONDS}
              disabled={disabled}
              onChange={(length) => onOptions({ ...o, length })}
            />
          </div>
          <NumberField
            label="Width (px)"
            value={o.width}
            min={80}
            max={1280}
            whole
            disabled={disabled}
            onChange={(width) => onOptions({ ...o, width })}
          />
          <Choice
            label="Pictures per second"
            value={o.fps}
            items={[
              [5, "5"],
              [10, "10"],
              [15, "15"],
              [20, "20"],
            ]}
            disabled={disabled}
            onPick={(fps) => onOptions({ ...o, fps })}
          />
        </div>
      );

    case "video-frames":
      return (
        <div className="space-y-4">
          <Choice
            label="Which pictures"
            value={o.mode}
            items={[
              ["count", "Evenly spread"],
              ["every", "Every few seconds"],
            ]}
            disabled={disabled}
            onPick={(mode) => onOptions({ ...o, mode })}
          />
          {o.mode === "count" ? (
            <NumberField
              key="count"
              label="How many"
              value={o.count}
              min={1}
              max={200}
              whole
              disabled={disabled}
              onChange={(count) => onOptions({ ...o, count })}
            />
          ) : (
            <NumberField
              key="every"
              label="Seconds between pictures"
              value={o.every}
              min={0.1}
              max={3600}
              disabled={disabled}
              onChange={(every) => onOptions({ ...o, every })}
            />
          )}
          <Choice
            label="Save as"
            value={o.format}
            items={[
              ["jpg", "JPG"],
              ["png", "PNG"],
            ]}
            disabled={disabled}
            onPick={(format) => onOptions({ ...o, format })}
          />
        </div>
      );

    case "audio-convert":
    case "audio-reverse":
      return (
        <div className="space-y-4">
          <SaveAs value={o} disabled={disabled} onChange={(out) => onOptions({ ...o, ...out })} />
        </div>
      );

    case "audio-trim":
      return (
        <div className="space-y-4">
          <RangeFields value={o} disabled={disabled} onChange={(range) => onOptions({ ...o, ...range })} />
          <Fades value={o} disabled={disabled} onChange={(fades) => onOptions({ ...o, fadeIn: fades.fadeIn, fadeOut: fades.fadeOut })} />
          <SaveAs value={o} disabled={disabled} onChange={(out) => onOptions({ ...o, ...out })} />
        </div>
      );

    case "audio-join":
      return (
        <div className="space-y-4">
          <NumberField
            label="Pause between sounds (s)"
            value={o.gap}
            min={0}
            max={10}
            disabled={disabled}
            onChange={(gap) => onOptions({ ...o, gap })}
          />
          <SaveAs value={o} disabled={disabled} onChange={(out) => onOptions({ ...o, ...out })} />
        </div>
      );

    case "audio-volume":
      return (
        <div className="space-y-4">
          <Choice
            label="Volume"
            value={o.mode}
            items={[
              ["even", "Full level"],
              ["gain", "Set it myself"],
            ]}
            disabled={disabled}
            onPick={(mode) => onOptions({ ...o, mode })}
          />
          {o.mode === "gain" ? (
            <>
              <Slider label="Change" value={o.db} min={-24} max={24} unit=" dB" disabled={disabled} onChange={(db) => onOptions({ ...o, db })} />
              {o.db > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Too much can make loud parts crackle. Full level never does.
                </p>
              ) : null}
            </>
          ) : null}
          <Fades value={o} disabled={disabled} onChange={(fades) => onOptions({ ...o, fadeIn: fades.fadeIn, fadeOut: fades.fadeOut })} />
          <SaveAs value={o} disabled={disabled} onChange={(out) => onOptions({ ...o, ...out })} />
        </div>
      );

    case "audio-speed":
      return (
        <div className="space-y-4">
          <Choice label="Speed" value={o.speed} items={SPEEDS} disabled={disabled} onPick={(speed) => onOptions({ ...o, speed })} />
          <NumberField
            label="Or type a speed (0.5 to 3)"
            value={o.speed}
            min={0.5}
            max={3}
            disabled={disabled}
            onChange={(speed) => onOptions({ ...o, speed })}
          />
          <CheckRow
            label="Keep the pitch"
            note="Off sounds like a tape played at the wrong speed."
            checked={o.keepPitch}
            disabled={disabled}
            onChange={(keepPitch) => onOptions({ ...o, keepPitch })}
          />
          <SaveAs value={o} disabled={disabled} onChange={(out) => onOptions({ ...o, ...out })} />
        </div>
      );

    case "audio-silence":
      return (
        <div className="space-y-4">
          <NumberField
            label="Shorten pauses longer than (s)"
            value={o.minPause}
            min={0.3}
            max={10}
            disabled={disabled}
            onChange={(minPause) => onOptions({ ...o, minPause })}
          />
          <Choice
            label="Background noise"
            value={o.threshold}
            items={[
              [-50, "Very quiet room"],
              [-40, "Normal"],
              [-30, "Noisy"],
            ]}
            disabled={disabled}
            onPick={(threshold) => onOptions({ ...o, threshold })}
          />
          <SaveAs value={o} disabled={disabled} onChange={(out) => onOptions({ ...o, ...out })} />
        </div>
      );
  }
}
