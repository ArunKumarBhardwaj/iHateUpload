"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { numberedBase } from "@/lib/batch";
import { decodePicture } from "@/lib/image-tools/decode";
import { CheckRow, Choice, ColourField, NumberField, Slider } from "@/components/workbench/controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SOCIAL_SIZES } from "@/lib/image-tools/layout";
import { neutralPhoto, IMAGE_DEFAULTS, type ImageToolOptions, type WatermarkSpot } from "@/lib/image-tools/settings";
import { cn } from "@/lib/utils";

const SPOTS: [WatermarkSpot, string][] = [
  ["tile", "All over"],
  ["center", "Center"],
  ["tl", "Top left"],
  ["tr", "Top right"],
  ["bl", "Bottom left"],
  ["br", "Bottom right"],
];

function BackgroundPhoto({ disabled, onLoad }: {
  disabled: boolean;
  onLoad: (canvas: HTMLCanvasElement) => void;
}) {
  const [file, setFile] = useState<File>();
  const [status, setStatus] = useState("");
  const commit = useEffectEvent(onLoad);
  useEffect(() => {
    if (!file) return;
    let active = true;
    decodePicture(file, 2560).then(({ canvas }) => {
      if (active) {
        commit(canvas);
        setStatus("Background ready");
      }
    }).catch(() => {
      if (active) setStatus("Could not read that photo. Try PNG or JPG.");
    });
    return () => { active = false; };
  }, [file]);
  return (
    <label className="block space-y-2 text-sm">
      Background photo
      <Input type="file" accept="image/*" disabled={disabled} onChange={event => {
        const next = event.target.files?.[0];
        if (next) {
          setStatus("Loading photo…");
          setFile(next);
        }
      }} />
      <span role="status" className="text-xs text-muted-foreground">{status}</span>
    </label>
  );
}

/** Settings for every tool that draws on a canvas. The live preview sits beside it. */
export function ImageToolsPanel({
  options: o,
  onOptions,
  disabled,
}: {
  options: ImageToolOptions;
  onOptions: (next: ImageToolOptions) => void;
  disabled: boolean;
}) {
  switch (o.kind) {
    case "image-redact":
      return (
        <div className="space-y-4">
          <Choice
            label="Hide with"
            value={o.style}
            items={[
              ["black", "Black box"],
              ["pixelate", "Pixelate"],
              ["blur", "Blur"],
            ]}
            disabled={disabled}
            onPick={(style) => onOptions({ ...o, style })}
          />
          {o.style !== "black" ? (
            <p className="text-xs text-muted-foreground">
              For passwords, card numbers and addresses use the black box. It leaves nothing to
              guess from.
            </p>
          ) : null}
          <div className="flex items-center justify-between gap-3 text-sm">
            <span className="text-muted-foreground" aria-live="polite">
              {o.boxes.length === 0
                ? "No boxes yet"
                : `${o.boxes.length} box${o.boxes.length === 1 ? "" : "es"}`}
            </span>
            {o.boxes.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-10 sm:h-7"
                disabled={disabled}
                onClick={() => onOptions({ ...o, boxes: [] })}
              >
                Clear all
              </Button>
            ) : null}
          </div>
        </div>
      );

    case "image-watermark":
      return (
        <div className="space-y-4">
          <div className="space-y-2">
            <label htmlFor="photo-mark" className="text-sm font-medium text-ink">
              Text
            </label>
            <Input
              id="photo-mark"
              value={o.text}
              maxLength={120}
              disabled={disabled}
              placeholder="© Your name"
              onChange={(e) => onOptions({ ...o, text: e.target.value })}
            />
          </div>
          <Choice
            label="Place"
            value={o.spot}
            items={SPOTS}
            disabled={disabled}
            // A corner stamp reads best level, a repeated one slanted.
            onPick={(spot) =>
              onOptions({
                ...o,
                spot,
                rotation: (spot === "tile") === (o.spot === "tile") ? o.rotation : spot === "tile" ? -30 : 0,
              })
            }
          />
          <Slider label="Size" value={o.size} min={2} max={30} disabled={disabled} onChange={(size) => onOptions({ ...o, size })} />
          <Slider label="Strength" value={o.opacity} min={5} max={100} disabled={disabled} onChange={(opacity) => onOptions({ ...o, opacity })} />
          <Slider label="Slant" value={o.rotation} min={-90} max={90} unit="°" disabled={disabled} onChange={(rotation) => onOptions({ ...o, rotation })} />
          <ColourField label="Colour" value={o.color} disabled={disabled} onChange={(color) => onOptions({ ...o, color })} />
        </div>
      );

    case "image-join":
      return (
        <div className="space-y-4">
          <Choice
            label="Layout"
            value={o.direction}
            items={[
              ["vertical", "Stacked"],
              ["horizontal", "Side by side"],
              ["grid", "Grid"],
            ]}
            disabled={disabled}
            onPick={(direction) => onOptions({ ...o, direction })}
          />
          <div className="grid grid-cols-2 gap-2">
            {o.direction === "grid" ? (
              <NumberField label="Columns" value={o.columns} min={1} max={20} whole disabled={disabled} onChange={(columns) => onOptions({ ...o, columns })} />
            ) : null}
            <NumberField label="Gap (px)" value={o.gap} min={0} max={1000} whole disabled={disabled} onChange={(gap) => onOptions({ ...o, gap })} />
          </div>
          <ColourField label="Gap and background colour" value={o.background} disabled={disabled} onChange={(background) => onOptions({ ...o, background })} />
          <CheckRow
            label="Match sizes"
            note={
              o.direction === "grid"
                ? "Every picture fills its cell as far as it can."
                : "Bigger pictures are scaled down so the edges line up."
            }
            checked={o.match}
            disabled={disabled}
            onChange={(match) => onOptions({ ...o, match })}
          />
        </div>
      );

    case "image-split":
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                [3, 3, "3 × 3"],
                [1, 3, "1 × 3"],
                [2, 2, "2 × 2"],
                [1, 2, "Left / right"],
                [2, 1, "Top / bottom"],
              ] as const
            ).map(([rows, cols, title]) => (
              <Button
                key={title}
                type="button"
                size="sm"
                className="h-10 sm:h-7"
                variant={o.rows === rows && o.cols === cols ? "default" : "outline"}
                aria-pressed={o.rows === rows && o.cols === cols}
                disabled={disabled}
                onClick={() => onOptions({ ...o, rows, cols })}
              >
                {title}
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Rows" value={o.rows} min={1} max={20} whole disabled={disabled} onChange={(rows) => onOptions({ ...o, rows })} />
            <NumberField label="Columns" value={o.cols} min={1} max={20} whole disabled={disabled} onChange={(cols) => onOptions({ ...o, cols })} />
          </div>
          <p className="text-xs text-muted-foreground">
            {o.rows * o.cols} tiles. For an Instagram grid, post the highest number first.
          </p>
        </div>
      );

    case "image-batch":
    case "image-convert":
      return (
        <div className="space-y-4">
          {o.kind === "image-batch" && (
            <>
              <CheckRow label="Limit image size" checked={o.resize} disabled={disabled}
                onChange={resize => onOptions({ ...o, resize })} />
              {o.resize && <NumberField label="Longest side (px)" min={1} max={16384} whole
                value={o.maxEdge} disabled={disabled} onChange={maxEdge => onOptions({ ...o, maxEdge })} />}
            </>
          )}
          <Choice
            label="Save as"
            value={o.format}
            items={[
              ...(o.kind === "image-batch" ? [["auto", "Auto"]] as const : []),
              ["jpg", "JPG"],
              ["png", "PNG"],
              ["webp", "WebP"],
            ]}
            disabled={disabled}
            onPick={format => {
              if (o.kind === "image-batch") onOptions({ ...o, format });
              else if (format !== "auto") onOptions({ ...o, format });
            }}
          />
          {o.format === "auto" && <p className="text-xs text-muted-foreground">Keep JPG, PNG and WebP. Save HEIC and BMP as JPG, other formats as PNG. Quality affects JPG and WebP.</p>}
          {o.format !== "png" && (
            <Slider label="Quality" value={o.quality} min={10} max={100} disabled={disabled} onChange={(quality) => onOptions({ ...o, quality })} />
          )}
          {o.format === "jpg" && (
            <ColourField label="Colour behind see-through areas" value={o.background} disabled={disabled} onChange={(background) => onOptions({ ...o, background })} />
          )}
          {o.kind === "image-batch" && (
            <label className="block space-y-1 text-sm font-medium">
              <span>Rename files (optional)</span>
              <Input value={o.prefix} maxLength={60} placeholder="Keep original names" disabled={disabled}
                onChange={event => onOptions({ ...o, prefix: event.target.value })} />
              <span className="block text-xs font-normal break-all text-muted-foreground">
                {numberedBase(o.prefix, 0) ? [0, 1].map(i => numberedBase(o.prefix, i)).join(", ") + "…" : "Enter a name to number images in list order."}
              </span>
            </label>
          )}
        </div>
      );

    case "image-pdf":
      return (
        <div className="space-y-4">
          <Choice
            label="Page size"
            value={o.page}
            items={[
              ["fit", "Same as picture"],
              ["a4", "A4"],
              ["letter", "Letter"],
            ]}
            disabled={disabled}
            onPick={(page) => onOptions({ ...o, page })}
          />
          <Choice
            label="Margin"
            value={o.margin}
            items={[
              ["none", "None"],
              ["small", "Small"],
              ["big", "Big"],
            ]}
            disabled={disabled}
            onPick={(margin) => onOptions({ ...o, margin })}
          />
        </div>
      );

    case "svg-png":
      return (
        <div className="space-y-4">
          <Choice
            label="Size"
            value={o.mode === "width" ? 0 : o.scale}
            items={[
              [1, "1×"],
              [2, "2×"],
              [3, "3×"],
              [4, "4×"],
              [8, "8×"],
              [0, "Exact width"],
            ]}
            disabled={disabled}
            onPick={(scale) =>
              onOptions(scale === 0 ? { ...o, mode: "width" } : { ...o, mode: "scale", scale })
            }
          />
          {o.mode === "width" ? (
            <NumberField label="Width (px)" value={o.width} min={1} max={16384} whole disabled={disabled} onChange={(width) => onOptions({ ...o, width })} />
          ) : null}
        </div>
      );

    case "image-cutout":
      return (
        <div className="space-y-4">
          <Choice
            label="Colour to remove"
            value={o.colour === "auto" ? "auto" : "pick"}
            items={[
              ["auto", "Find it for me"],
              ["pick", "Pick a colour"],
            ]}
            disabled={disabled}
            onPick={(mode) => onOptions({ ...o, colour: mode === "auto" ? "auto" : "#ffffff" })}
          />
          {o.colour !== "auto" ? (
            <ColourField label="Background colour" value={o.colour} disabled={disabled} onChange={(colour) => onOptions({ ...o, colour })} />
          ) : null}
          <Slider label="Tolerance" value={o.tolerance} min={0} max={100} disabled={disabled} onChange={(tolerance) => onOptions({ ...o, tolerance })} />
          <Choice
            label="Where"
            value={o.reach}
            items={[
              ["everywhere", "Everywhere"],
              ["edges", "Only around the outside"],
            ]}
            disabled={disabled}
            onPick={(reach) => onOptions({ ...o, reach })}
          />
          <CheckRow
            label="Trim empty edges"
            checked={o.trim}
            disabled={disabled}
            onChange={(trim) => onOptions({ ...o, trim })}
          />
        </div>
      );

    case "photo-editor":
      return (
        <div className="space-y-4">
          <Choice label="Center crop" value={o.crop} disabled={disabled}
            items={[["original", "Original"], ["square", "1:1"], ["portrait", "4:5"], ["wide", "16:9"]]}
            onPick={(crop) => onOptions({ ...o, crop })} />
          <Choice label="Rotate" value={o.rotation} disabled={disabled}
            items={[[0, "0°"], [90, "90°"], [180, "180°"], [270, "270°"]]}
            onPick={(rotation) => onOptions({ ...o, rotation })} />
          <CheckRow label="Flip horizontally" checked={o.flip} disabled={disabled}
            onChange={(flip) => onOptions({ ...o, flip })} />
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Light &amp; color</span>
            <Button type="button" size="sm" variant="ghost" disabled={disabled}
              onClick={() => onOptions({ ...o, ...neutralPhoto })}>Reset adjustments</Button>
          </div>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filters">
            {[
              { name: "Natural", contrast: 100, saturation: 100, warmth: 0 },
              { name: "Vivid", contrast: 114, saturation: 135, warmth: 0 },
              { name: "Golden", contrast: 105, saturation: 110, warmth: 36 },
              { name: "Mono", contrast: 115, saturation: 0, warmth: 0 },
            ].map(({ name, contrast, saturation, warmth }) => (
              <Button type="button" key={name} size="sm" variant="outline" disabled={disabled}
                aria-pressed={o.contrast === contrast && o.saturation === saturation && o.warmth === warmth}
                className="aria-pressed:border-signal aria-pressed:bg-signal/10"
                onClick={() => onOptions({ ...o, contrast, saturation, warmth })}>
                {name}
              </Button>
            ))}
          </div>
          {(["brightness", "contrast", "saturation", "warmth"] as const).map((key) => (
            <Slider key={key} label={key[0].toUpperCase() + key.slice(1)} value={o[key]}
              min={key === "warmth" ? -100 : 0} max={key === "warmth" ? 100 : 200}
              disabled={disabled} onChange={(value) => onOptions({ ...o, [key]: value })} />
          ))}
          <details className="space-y-3">
            <summary className="cursor-pointer text-sm font-medium">Advanced light adjustments</summary>
            {(["exposure", "shadows", "highlights"] as const).map(key => (
              <Slider key={key} label={key[0].toUpperCase() + key.slice(1)} value={o[key]} min={-100} max={100}
                disabled={disabled} onChange={value => onOptions({ ...o, [key]: value })} />
            ))}
          </details>
          {(["fade", "vignette"] as const).map(key => (
            <Slider key={key} label={key === "fade" ? "Fade" : "Vignette"} value={o[key] ?? 0}
              min={0} max={100} disabled={disabled} onChange={value => onOptions({ ...o, [key]: value })} />
          ))}
          <Choice label="Save as" value={o.format} disabled={disabled}
            items={[["png", "PNG"], ["jpg", "JPG"], ["webp", "WebP"]]}
            onPick={(format) => onOptions({ ...o, format })} />
          <Button type="button" size="sm" variant="outline" disabled={disabled}
            onClick={() => onOptions(IMAGE_DEFAULTS[o.kind])}>Reset edits</Button>
        </div>
      );

    case "screenshot-studio":
      return (
        <div className="space-y-4">
          <label className="block text-sm font-medium">
            PNG size
            <select value={o.preset ?? ""} disabled={disabled}
              className="mt-2 h-10 w-full min-w-0 rounded-lg border border-ink/15 bg-card px-2 text-sm"
              onChange={event => onOptions({ ...o, preset: SOCIAL_SIZES.find(size => size.id === event.target.value)?.id })}>
              <option value="">Auto · Fit screenshot</option>
              {SOCIAL_SIZES.map(size => (
                <option key={size.id} value={size.id}>{size.title} · {size.width} × {size.height}</option>
              ))}
            </select>
          </label>
          <Choice label="Frame" value={o.frame} disabled={disabled}
            items={[["none", "None"], ["light", "Light"], ["dark", "Dark"], ["phone", "Phone"],
              ["tablet", "Tablet"], ["laptop", "Laptop"], ["desktop", "Desktop"]]}
            onPick={(frame) => onOptions({ ...o, frame })} />
          <Choice label="Background" value={o.background} disabled={disabled}
            items={[["sky", "Sky"], ["sunset", "Sunset"], ["mint", "Mint"], ["solid", "Solid"],
              ["gradient", "Gradient"], ["photo", "Photo"], ["transparent", "Transparent"]]}
            onPick={(background) => onOptions({ ...o, background })} />
          {o.background === "photo" && (
            <BackgroundPhoto disabled={disabled} onLoad={backdrop => onOptions({ ...o, backdrop })} />
          )}
          {o.background === "solid" && (
            <ColourField label="Background color" value={o.color} disabled={disabled}
              onChange={(color) => onOptions({ ...o, color })} />
          )}
          {o.background === "gradient" && (
            <>
              <div className="flex flex-wrap gap-4">
                <ColourField label="Start" value={o.color} disabled={disabled}
                  onChange={color => onOptions({ ...o, color })} />
                <ColourField label="End" value={o.endColor ?? "#6366f1"} disabled={disabled}
                  onChange={endColor => onOptions({ ...o, endColor })} />
              </div>
              <Slider label="Gradient angle" value={o.angle ?? 45} min={0} max={360} unit="°"
                disabled={disabled} onChange={angle => onOptions({ ...o, angle })} />
            </>
          )}
          <Slider label="Padding" value={o.padding} min={0} max={40} disabled={disabled}
            onChange={(padding) => onOptions({ ...o, padding })} />
          <Slider label="Corner radius" value={o.radius} min={0} max={20} disabled={disabled}
            onChange={(radius) => onOptions({ ...o, radius })} />
          <Slider label="Shadow" value={o.shadow} min={0} max={100} disabled={disabled || o.padding === 0}
            onChange={(shadow) => onOptions({ ...o, shadow })} />
          <Button type="button" size="sm" variant="outline" disabled={disabled}
            onClick={() => onOptions({ ...IMAGE_DEFAULTS[o.kind], layers: o.layers })}>Reset frame</Button>
        </div>
      );

    case "image-round":
      return (
        <div className="space-y-4">
          <Choice
            label="Shape"
            value={o.shape}
            items={[
              ["circle", "Circle"],
              ["rounded", "Rounded corners"],
            ]}
            disabled={disabled}
            onPick={(shape) => onOptions({ ...o, shape })}
          />
          {o.shape === "rounded" ? (
            <Slider label="Roundness" value={o.radius} min={1} max={50} disabled={disabled} onChange={(radius) => onOptions({ ...o, radius })} />
          ) : (
            <p className="text-xs text-muted-foreground">The circle is cut from the middle of the picture.</p>
          )}
        </div>
      );

    case "image-mono":
      return (
        <div className="space-y-4">
          <Choice
            label="Look"
            value={o.style}
            items={[
              ["gray", "Grey"],
              ["bw", "Black and white"],
              ["dither", "Dots"],
            ]}
            disabled={disabled}
            onPick={(style) => onOptions({ ...o, style })}
          />
          {o.style === "bw" ? (
            <>
              <CheckRow
                label="Pick the level for me"
                note="Splits dark from light for each picture."
                checked={o.auto}
                disabled={disabled}
                onChange={(auto) => onOptions({ ...o, auto })}
              />
              {o.auto ? null : (
                <Slider label="Darkness" value={o.level} min={1} max={99} disabled={disabled} onChange={(level) => onOptions({ ...o, level })} />
              )}
            </>
          ) : (
            <p className="text-xs text-muted-foreground">
              {o.style === "gray" ? "Every shade is kept, like a black and white photo." : "Only black and white dots, spread to keep the shading."}
            </p>
          )}
        </div>
      );

    case "gif":
      return (
        <div className="space-y-4">
          <NumberField label="Time per picture (ms)" value={o.delayMs} min={20} max={60000} whole disabled={disabled} onChange={(delayMs) => onOptions({ ...o, delayMs })} />
          <NumberField label="Width (px)" value={o.width} min={16} max={1920} whole disabled={disabled} onChange={(width) => onOptions({ ...o, width })} />
          <Choice
            label="Pictures with another shape"
            value={o.fit}
            items={[
              ["fit", "Show all of it"],
              ["fill", "Fill the frame"],
            ]}
            disabled={disabled}
            onPick={(fit) => onOptions({ ...o, fit })}
          />
          <CheckRow label="Loop forever" checked={o.loop} disabled={disabled} onChange={(loop) => onOptions({ ...o, loop })} />
        </div>
      );

    case "social":
      return (
        <div className="space-y-4">
          <div className="space-y-2" role="group" aria-label="Where you will post it">
            <p className="text-sm font-medium text-ink">Where you will post it</p>
            <div className="grid grid-cols-2 gap-2">
              {SOCIAL_SIZES.map((size) => (
                <button
                  key={size.id}
                  type="button"
                  aria-pressed={o.size === size.id}
                  disabled={disabled}
                  onClick={() => onOptions({ ...o, size: size.id })}
                  className={cn(
                    "pressable rounded-xl border px-3 py-2 text-left",
                    o.size === size.id
                      ? "border-signal bg-signal/10"
                      : "border-ink/10 bg-card hover:border-ink/25",
                  )}
                >
                  <span className="block text-sm leading-tight font-medium text-ink">{size.title}</span>
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {size.width} × {size.height}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <Choice
            label="Fit"
            value={o.fit}
            items={[
              ["fill", "Fill, crop the edges"],
              ["fit", "Show the whole photo"],
            ]}
            disabled={disabled}
            onPick={(fit) => onOptions({ ...o, fit })}
          />
          {o.fit === "fit" ? (
            <>
              <Choice
                label="Space around it"
                value={o.background === "blur" ? "blur" : "colour"}
                items={[
                  ["blur", "Blurred photo"],
                  ["colour", "Plain colour"],
                ]}
                disabled={disabled}
                onPick={(mode) => onOptions({ ...o, background: mode === "blur" ? "blur" : "#ffffff" })}
              />
              {o.background !== "blur" ? (
                <ColourField label="Colour" value={o.background} disabled={disabled} onChange={(background) => onOptions({ ...o, background })} />
              ) : null}
            </>
          ) : null}
        </div>
      );
  }
}
