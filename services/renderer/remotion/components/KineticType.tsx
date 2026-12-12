import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring } from "remotion";
import type { SceneTheme } from "../theme";

/** Bold display text reveals word-by-word with a spring pop — the title-card / text-only scene device. */
export const KineticType: React.FC<{
  title?: string;
  caption?: string;
  theme: SceneTheme;
}> = ({ title, caption, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = (title ?? "").split(" ").filter(Boolean);

  return (
    <AbsoluteFill
      style={{
        background: theme.ink,
        alignItems: "center",
        justifyContent: "center",
        flexDirection: "column",
        gap: 24,
        padding: 40,
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0 18px" }}>
        {words.map((word, i) => {
          const delay = i * 4;
          const s = spring({ frame: frame - delay, fps, config: { damping: 12 } });
          return (
            <span
              key={i}
              style={{
                fontFamily: theme.displayFont,
                fontSize: 72,
                fontWeight: 700,
                color: i % 2 === 0 ? theme.text : theme.accent,
                transform: `translateY(${(1 - s) * 40}px) scale(${0.85 + s * 0.15})`,
                opacity: s,
              }}
            >
              {word}
            </span>
          );
        })}
      </div>
      {caption ? (
        <div
          style={{
            fontFamily: "monospace",
            fontSize: 20,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: theme.textMuted,
            opacity: spring({ frame: frame - words.length * 4 - 6, fps }),
          }}
        >
          {caption}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
