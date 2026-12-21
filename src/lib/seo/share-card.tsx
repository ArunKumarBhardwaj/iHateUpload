import { ImageResponse } from "next/og";

/** Share-card size used by Facebook, LinkedIn, X and WhatsApp previews. */
export const SHARE_SIZE = { width: 1200, height: 630 };

/** Cut text to `max` characters on a word boundary. */
export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,.;:—-]+$/, "")}…`;
}

/** The picture a link preview shows: brand, headline, one line of detail. */
export function shareCard({ kicker, title, detail }: { kicker: string; title: string; detail: string }) {
  const headline = clip(title, 60);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: "linear-gradient(135deg, #ffffff 0%, #eef3fe 100%)",
          color: "#0f172a",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 14,
              background: "#1f64ea",
              color: "#ffffff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            i
          </div>
          <div style={{ fontSize: 34, fontWeight: 700 }}>iHateUpload</div>
          <div style={{ fontSize: 26, color: "#1f64ea", marginLeft: 12 }}>{kicker}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: headline.length > 34 ? 64 : 80, fontWeight: 700, lineHeight: 1.08 }}>
            {headline}
          </div>
          <div style={{ fontSize: 32, color: "#475569", lineHeight: 1.35 }}>{clip(detail, 120)}</div>
        </div>
        <div style={{ display: "flex", gap: 14, fontSize: 26, color: "#0f172a" }}>
          {["Free", "No upload", "Runs in your browser"].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                padding: "10px 22px",
                borderRadius: 999,
                background: "#ffffff",
                border: "2px solid #c7d6fb",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    SHARE_SIZE,
  );
}
