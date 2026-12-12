import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, interpolate } from "remotion";
import type { SceneTheme } from "../theme";

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Humanizes a statistic_key into a short label, e.g. "total_photos" -> "Photos". */
function labelFor(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\btotal\b/i, "")
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Extracts the single most representative number out of a statistic's (purely factual — never AI-estimated) value shape. */
function numberFor(value: unknown): number | null {
  if (typeof value !== "object" || value === null) return typeof value === "number" ? value : null;
  const v = value as Record<string, unknown>;
  if (typeof v.count === "number") return v.count;
  if (typeof v.days === "number") return v.days;
  const firstNumber = Object.values(v).find((x) => typeof x === "number");
  return typeof firstNumber === "number" ? firstNumber : null;
}

function captionFor(key: string, value: unknown): string | null {
  if (typeof value !== "object" || value === null) return null;
  const v = value as Record<string, unknown>;
  if (key === "most_photographed_month" && typeof v.month === "number") return MONTH_NAMES[v.month - 1] ?? null;
  if (key === "most_photographed_day" && typeof v.date === "string") return v.date;
  return null;
}

/** Numbers tick up to their final value — the "your year in numbers" statistic-scene device. Never computes a number itself; only renders statistics already computed server-side. */
export const AnimatedCounter: React.FC<{
  statistics: { key: string; value: unknown }[];
  headline?: string | null;
  theme: SceneTheme;
}> = ({ statistics, headline, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items = statistics.map((s) => ({ ...s, n: numberFor(s.value), caption: captionFor(s.key, s.value) })).filter((s) => s.n !== null);

  return (
    <AbsoluteFill style={{ background: theme.ink, alignItems: "center", justifyContent: "center", padding: 48 }}>
      {headline ? (
        <div
          style={{
            fontFamily: "monospace",
            fontSize: 18,
            letterSpacing: "0.2em",
            textTransform: "uppercase",
            color: theme.textMuted,
            marginBottom: 32,
            opacity: spring({ frame, fps }),
          }}
        >
          {headline}
        </div>
      ) : null}
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 36 }}>
        {items.slice(0, 4).map((item, i) => {
          const delay = i * 6;
          const s = spring({ frame: frame - delay, fps, config: { damping: 20 } });
          const displayed = Math.round(interpolate(s, [0, 1], [0, item.n as number]));
          return (
            <div key={item.key} style={{ textAlign: "center", opacity: spring({ frame: frame - delay, fps }) }}>
              <div style={{ fontFamily: theme.displayFont, fontWeight: 800, fontSize: 88, color: theme.accent }}>
                {displayed.toLocaleString()}
              </div>
              <div style={{ fontFamily: theme.sansFont, fontSize: 18, color: theme.textMuted, marginTop: 4 }}>
                {labelFor(item.key)}
                {item.caption ? ` · ${item.caption}` : ""}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
