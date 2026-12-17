export type Point = { x: number; y: number };
export type Stroke = "Pen" | "Arrow" | "Box" | "Highlight";
export type Layer = Point & {
  id: string;
  color: string;
  size: number;
  opacity: number;
  hidden: boolean;
} & (
  | { kind: Stroke; points: Point[] }
  | { kind: "Text"; text: string }
  | { kind: "Image"; image: HTMLCanvasElement }
);

// Coordinates are fractions of the final canvas, shared by the preview and every export.
export function drawLayers(canvas: HTMLCanvasElement, layers: Layer[]) {
  const ctx = canvas.getContext("2d")!;
  const { width, height } = canvas;
  const edge = Math.min(width, height);
  for (const layer of layers) {
    if (layer.hidden) continue;
    ctx.save();
    ctx.globalAlpha = layer.opacity / 100;
    ctx.fillStyle = ctx.strokeStyle = layer.color;
    ctx.translate(layer.x * width, layer.y * height);
    ctx.lineCap = ctx.lineJoin = "round";
    const size = edge * layer.size / 100;
    if (layer.kind === "Text") {
      ctx.font = `bold ${size}px sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(layer.text, 0, 0, width * 0.98);
    } else if (layer.kind === "Image") {
      const scale = size / Math.max(layer.image.width, layer.image.height);
      const w = layer.image.width * scale, h = layer.image.height * scale;
      ctx.drawImage(layer.image, -w / 2, -h / 2, w, h);
    } else {
      const [first] = layer.points;
      const last = layer.points[layer.points.length - 1];
      const x = first.x * width, y = first.y * height;
      const dx = last.x * width - x, dy = last.y * height - y;
      ctx.lineWidth = size / 10;
      if (layer.kind === "Box") ctx.strokeRect(x, y, dx, dy);
      else if (layer.kind === "Highlight") ctx.fillRect(x, y, dx, dy);
      else {
        ctx.beginPath();
        ctx.moveTo(x, y);
        if (layer.kind === "Pen") {
          for (const point of layer.points) ctx.lineTo(point.x * width, point.y * height);
        } else {
          const angle = Math.atan2(dy, dx);
          const head = Math.min(size * 0.55, Math.hypot(dx, dy) * 0.45);
          ctx.lineTo(x + dx, y + dy);
          for (const side of [-0.55, 0.55]) {
            ctx.moveTo(x + dx, y + dy);
            ctx.lineTo(x + dx - head * Math.cos(angle + side), y + dy - head * Math.sin(angle + side));
          }
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }
  return canvas;
}
