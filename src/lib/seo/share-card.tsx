import { readFileSync } from "node:fs";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { BRAND, LogoMark } from "@/components/logo";
import { clip } from "@/lib/seo/fit";

/** Share-card size used by Facebook, LinkedIn, X and WhatsApp previews. */
export const SHARE_SIZE = { width: 1200, height: 630 };

// The brand font again: link previews are drawn without a browser, which needs a plain TTF per weight.
const fonts = ([400, 700] as const).map((weight) => ({
  name: "Gabarito",
  weight,
  style: "normal" as const,
  data: readFileSync(join(process.cwd(), `src/app/fonts/gabarito-${weight}.ttf`)),
}));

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
          background: BRAND.lilac,
          color: BRAND.ink,
          fontFamily: "Gabarito",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <LogoMark size={60} />
          <div style={{ fontSize: 42, fontWeight: 700, letterSpacing: "-0.03em" }}>iHateUpload</div>
          <div style={{ fontSize: 26, color: "#4035b8", marginLeft: 12 }}>{kicker}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div style={{ fontSize: headline.length > 34 ? 64 : 80, fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.025em" }}>
            {headline}
          </div>
          <div style={{ fontSize: 32, color: "#433f51", lineHeight: 1.35 }}>{clip(detail, 120)}</div>
        </div>
        <div style={{ display: "flex", gap: 14, fontSize: 26, color: BRAND.ink }}>
          {["Free", "No upload", "Runs in your browser"].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                padding: "10px 22px",
                borderRadius: 999,
                background: "#ffffff",
                }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...SHARE_SIZE, fonts },
  );
}
