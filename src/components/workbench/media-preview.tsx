"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { freeCanvas, stampSheet } from "@/lib/image-tools/effects";
import { cropRect, formatTime, isMediaToolOptions } from "@/lib/media-tools/settings";
import type { ToolOptions } from "@/lib/tool-options";

type Size = { width: number; height: number };

/** Plays the first file and shows what the current settings would do to it. */
export function MediaPreview({
  file,
  options,
  onOptions,
  disabled,
}: {
  file: File;
  options: ToolOptions;
  onOptions: (next: ToolOptions) => void;
  disabled: boolean;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [size, setSize] = useState<Size | null>(null);
  const [playing, setPlaying] = useState(false);
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");

  useEffect(() => {
    const player = ref.current;
    if (!player) return;
    const url = URL.createObjectURL(file);
    player.src = url;
    return () => {
      player.removeAttribute("src");
      player.load();
      URL.revokeObjectURL(url);
    };
  }, [file]);

  const o = isMediaToolOptions(options) ? options : null;
  const speed = o?.kind === "video-speed" || o?.kind === "audio-speed" ? o.speed : 1;
  const keepPitch = o?.kind !== "audio-speed" || o.keepPitch;
  useEffect(() => {
    const player = ref.current;
    if (!player) return;
    player.playbackRate = speed;
    player.preservesPitch = keepPitch;
  }, [speed, keepPitch, state]);

  const isVideo = size !== null && size.width > 0;

  // Watermark Video: the stamp drawn over the player as it will be over every frame.
  const stamp = options.kind === "image-watermark" ? options : null;
  const stampRef = useRef<HTMLCanvasElement>(null);
  const stampKey = stamp ? JSON.stringify(stamp) : "";
  useEffect(() => {
    const canvas = stampRef.current;
    if (!canvas || !stamp || !size || size.width === 0) return;
    // Sizes follow the shorter side, so a smaller sheet looks the same as the full frame.
    const scale = Math.min(1, 960 / size.width);
    canvas.width = Math.round(size.width * scale);
    canvas.height = Math.round(size.height * scale);
    const ctx = canvas.getContext("2d")!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const sheet = stampSheet(canvas.width, canvas.height, stamp);
    ctx.drawImage(sheet, 0, 0);
    freeCanvas(sheet);
    // stampKey stands for every field of the stamp.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stampKey, size]);
  const crop = o?.kind === "video-crop" && size && isVideo ? cropRect(size.width, size.height, o) : null;
  const turn = o?.kind === "video-rotate" ? o : null;
  const sideways = turn ? turn.degrees % 180 !== 0 : false;

  /** A frame or a turn on top of the picture would cover or tilt the player's own buttons. */
  const ownControls = Boolean(crop) || (turn !== null && isVideo);
  const toggle = () => {
    const player = ref.current;
    if (!player) return;
    if (player.paused) void player.play().catch(() => {});
    else player.pause();
  };

  const mark = (which: "start" | "end") => {
    const player = ref.current;
    if (!player || !o) return;
    const now = Math.round(player.currentTime * 10) / 10;
    if (o.kind === "video-trim" || o.kind === "audio-trim" || o.kind === "video-speed") {
      if (which === "start") onOptions({ ...o, start: now, end: o.end !== null && o.end <= now ? null : o.end });
      else onOptions({ ...o, end: now, start: o.start >= now ? 0 : o.start });
    }
    if (o.kind === "video-gif") onOptions({ ...o, start: now });
  };

  if (state === "failed") {
    return (
      <p className="rounded-xl border border-ink/10 bg-card p-4 text-sm text-muted-foreground">
        This browser cannot play {file.name} here. The tool may still be able to work on it.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div
        className={
          isVideo
            ? "relative mx-auto flex w-fit max-w-full items-center justify-center overflow-hidden rounded-xl bg-ink"
            : "rounded-xl border border-ink/10 bg-card p-4"
        }
        // A turned video needs a square to turn in, or its ends are cut off.
        style={isVideo && sideways ? { aspectRatio: "1", width: "min(100%, 26rem)" } : undefined}
      >
        <video
          ref={ref}
          controls={!ownControls}
          playsInline
          preload="metadata"
          aria-label={`Preview of ${file.name}`}
          className={isVideo ? "max-h-[26rem] max-w-full" : "h-14 w-full"}
          style={
            turn
              ? { transform: `scaleX(${turn.mirror ? -1 : 1}) rotate(${turn.degrees}deg)` }
              : undefined
          }
          onLoadedMetadata={(e) => {
            setSize({ width: e.currentTarget.videoWidth, height: e.currentTarget.videoHeight });
            setState("ready");
          }}
          onError={() => setState("failed")}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
        />
        {stamp && isVideo ? (
          <canvas ref={stampRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />
        ) : null}
        {crop && size ? (
          <div
            aria-hidden
            className="pointer-events-none absolute border-2 border-white shadow-[0_0_0_200rem_rgba(17,18,20,0.6)]"
            style={{
              left: `${(crop.left / size.width) * 100}%`,
              top: `${(crop.top / size.height) * 100}%`,
              width: `${(crop.width / size.width) * 100}%`,
              height: `${(crop.height / size.height) * 100}%`,
            }}
          />
        ) : null}
      </div>
      {ownControls ? (
        <div className="flex items-center justify-center gap-3">
          <Button type="button" variant="outline" className="h-10" onClick={toggle}>
            {playing ? "Pause" : "Play"}
          </Button>
          {crop ? (
            <p className="text-sm text-muted-foreground tabular-nums">
              {crop.width} × {crop.height}
            </p>
          ) : null}
        </div>
      ) : null}
      {o && (o.kind === "video-trim" || o.kind === "audio-trim" || o.kind === "video-speed" || o.kind === "video-gif") ? (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button type="button" variant="outline" className="h-10" disabled={disabled} onClick={() => mark("start")}>
            Start here
          </Button>
          {o.kind !== "video-gif" ? (
            <Button type="button" variant="outline" className="h-10" disabled={disabled} onClick={() => mark("end")}>
              End here
            </Button>
          ) : null}
          <p className="w-full text-center text-sm text-muted-foreground tabular-nums" aria-live="polite">
            {o.kind === "video-gif"
              ? `From ${formatTime(o.start)} for ${o.length} s`
              : `${formatTime(o.start)} to ${o.end === null ? "the end" : formatTime(o.end)}`}
          </p>
        </div>
      ) : null}
    </div>
  );
}
