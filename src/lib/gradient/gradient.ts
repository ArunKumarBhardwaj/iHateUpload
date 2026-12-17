export type Stop = { id: number; color: string; position: number };
export type Gradient = {
  type: "linear" | "radial";
  angle: number;
  x: number;
  y: number;
  stops: Stop[];
};

export function gradientCss({ type, angle, x, y, stops }: Gradient) {
  const direction = type === "linear" ? angle + "deg" : `circle at ${x}% ${y}%`;
  const colors = stops.map(s => `${s.color} ${s.position}%`);
  return `${type}-gradient(${direction}, ${colors.join(", ")})`;
}

export function addStop(stops: Stop[], position?: number) {
  if (position === undefined) {
    const edges = [0, ...stops.map(s => s.position), 100];
    let widest = -1;
    for (let i = 1; i < edges.length; i++) {
      const gap = edges[i] - edges[i - 1];
      if (gap > widest) {
        widest = gap;
        position = Math.round(edges[i] - gap / 2);
      }
    }
  }
  const at = position ?? 50;
  const next = stops.findIndex(s => s.position > at);
  const right = stops[next] ?? stops[stops.length - 1];
  const left = stops[next - 1] ?? right;
  const fraction = (at - left.position) / (right.position - left.position || 1);
  const color = "#" + [1, 3, 5].map(i => {
    const a = parseInt(left.color.slice(i, i + 2), 16);
    const b = parseInt(right.color.slice(i, i + 2), 16);
    return Math.round(a + (b - a) * fraction).toString(16).padStart(2, "0");
  }).join("").toUpperCase();
  const id = Math.max(...stops.map(s => s.id)) + 1;
  return [...stops, { id, color, position: at }].sort((a, b) => a.position - b.position);
}

function geometry(g: Gradient, width: number, height: number) {
  if (g.type === "radial") {
    const cx = width * g.x / 100;
    const cy = height * g.y / 100;
    const radius = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
    return `cx="${cx}" cy="${cy}" r="${radius}"`;
  }
  // CSS projects the farthest corner onto the gradient line through the center.
  const radians = g.angle * Math.PI / 180;
  const dx = Math.sin(radians);
  const dy = -Math.cos(radians);
  const half = (width * Math.abs(dx) + height * Math.abs(dy)) / 2;
  return `x1="${width / 2 - dx * half}" y1="${height / 2 - dy * half}" x2="${width / 2 + dx * half}" y2="${height / 2 + dy * half}"`;
}

export function gradientSvg(g: Gradient, width: number, height: number) {
  const tag = g.type + "Gradient";
  const stops = g.stops.map(({ color, position }) =>
    `<stop offset="${position}%" stop-color="${color}"/>`
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<defs><${tag} id="gradient" gradientUnits="userSpaceOnUse" ${geometry(g, width, height)}>${stops}</${tag}></defs>
<rect width="100%" height="100%" fill="url(#gradient)"/>
</svg>`;
}

export async function gradientPng(svg: Blob) {
  const image = new Image();
  image.src = URL.createObjectURL(svg);
  try {
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG encoding failed")), "image/png")
    );
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
