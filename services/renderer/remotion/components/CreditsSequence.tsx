import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import type { SceneTheme } from "../theme";

/** End-of-movie credits scroll for the closing "Next Chapter" scene. */
export const CreditsSequence: React.FC<{
  title?: string;
  caption?: string;
  voiceoverText?: string;
  theme: SceneTheme;
  durationInFrames: number;
}> = ({ title, caption, voiceoverText, theme, durationInFrames }) => {
  const frame = useCurrentFrame();
  const y = interpolate(frame, [0, durationInFrames], [120, -40]);
  const fadeOut = interpolate(frame, [durationInFrames - 20, durationInFrames], [1, 0], {
    extrapolateLeft: "clamp",
  });

  return (
    <AbsoluteFill style={{ background: theme.ink, alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          transform: `translateY(${y}px)`,
          opacity: fadeOut,
          textAlign: "center",
          display: "flex",
          flexDirection: "column",
          gap: 20,
          padding: "0 48px",
        }}
      >
        <div style={{ fontFamily: "monospace", letterSpacing: "0.3em", textTransform: "uppercase", color: theme.accent, fontSize: 16 }}>
          {title ?? "Next Chapter"}
        </div>
        {caption ? (
          <div style={{ fontFamily: theme.displayFont, fontSize: 48, color: theme.text, fontWeight: 700 }}>{caption}</div>
        ) : null}
        {voiceoverText ? (
          <div style={{ fontSize: 22, color: theme.textMuted, marginTop: 24 }}>{voiceoverText}</div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};
