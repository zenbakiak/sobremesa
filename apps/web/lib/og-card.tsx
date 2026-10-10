import { ImageResponse } from "next/og";
import { t } from "@/lib/i18n";

// Share card (og:image) drawn with next/og: 1200×630 PNG, flat colours so it stays small.
// Used for the home page and for recipes without a cover photo.

export const OG_SIZE = { width: 1200, height: 630 };

const PAPER = "#fbf6ee", INK = "#2b211b", MUTED = "#7a6a5d", ACCENT = "#b5482a";

export function ogCard({ kicker, title, subtitle, meta = [], footer = t("site.name") }: { kicker: string; title: string; subtitle?: string; meta?: string[]; footer?: string }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, color: INK }}>
        <div style={{ width: 24, height: "100%", background: ACCENT }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px" }}>
          <div style={{ display: "flex", fontSize: 30, color: ACCENT, letterSpacing: 2, textTransform: "uppercase" }}>{kicker}</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div style={{ display: "flex", fontSize: title.length > 40 ? 64 : 80, lineHeight: 1.05 }}>{title}</div>
            {subtitle && <div style={{ display: "flex", fontSize: 32, color: MUTED, lineHeight: 1.3 }}>{subtitle}</div>}
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 28, color: MUTED }}>
            <div style={{ display: "flex", gap: 28 }}>{meta.map((m) => <span key={m}>{m}</span>)}</div>
            <div style={{ display: "flex", fontSize: 40, color: INK }}>{footer}</div>
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } },
  );
}
