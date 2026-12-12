import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import type { SceneTheme } from "../theme";

/** A desk-calendar page flip reveal — used for date/month-anchored statistic or reflection scenes. */
export const CalendarFlip: React.FC<{
  headline?: string | null;
  caption?: string | null;
  theme: SceneTheme;
}> = ({ headline, caption, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const flip = interpolate(frame, [0, fps * 0.6], [0, 1], { extrapolateRight: "clamp" });
  const rotateX = interpolate(flip, [0, 1], [-90, 0]);

  return (
    <AbsoluteFill style={{ background: theme.ink, alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          width: 320,
          background: theme.paper,
          borderRadius: 10,
          boxShadow: "0 24px 60px rgba(0,0,0,0.5)",
          transform: `perspective(900px) rotateX(${rotateX}deg)`,
          transformOrigin: "top center",
          overflow: "hidden",
        }}
      >
        <div style={{ background: theme.accent, padding: "10px 0", textAlign: "center" }}>
          <div style={{ fontFamily: "monospace", fontSize: 14, letterSpacing: "0.2em", color: "#111", textTransform: "uppercase" }}>
            {caption ?? "This month"}
          </div>
        </div>
        <div style={{ padding: "36px 24px 44px", textAlign: "center" }}>
          <div style={{ fontFamily: theme.displayFont, fontWeight: 800, fontSize: 56, color: "#111" }}>{headline}</div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
