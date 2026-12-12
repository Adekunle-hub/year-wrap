import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, spring } from "remotion";
import type { SceneTheme } from "../theme";

/** A large digit counts down (3-2-1) then the headline/caption pop in — the movie's opening beat. */
export const Countdown: React.FC<{
  headline?: string | null;
  caption?: string | null;
  theme: SceneTheme;
  durationInFrames: number;
}> = ({ headline, caption, theme, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const countFrames = Math.min(fps * 3, Math.max(0, durationInFrames - fps * 1.5));
  const digit = Math.max(1, 3 - Math.floor((frame / countFrames) * 3));
  const inCountdown = frame < countFrames;

  const textIn = spring({ frame: frame - countFrames, fps, config: { damping: 16 } });

  return (
    <AbsoluteFill style={{ background: theme.ink, alignItems: "center", justifyContent: "center" }}>
      {inCountdown ? (
        <div
          style={{
            fontFamily: theme.displayFont,
            fontWeight: 800,
            fontSize: 220,
            color: theme.accent,
            opacity: interpolate(frame % Math.max(1, countFrames / 3), [0, 6, countFrames / 3 - 6, countFrames / 3], [0, 1, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          {digit}
        </div>
      ) : (
        <div style={{ textAlign: "center", padding: "0 48px", opacity: textIn, transform: `translateY(${(1 - textIn) * 24}px)` }}>
          <div style={{ fontFamily: theme.displayFont, fontWeight: 700, fontSize: 48, color: theme.text }}>{headline}</div>
          {caption ? <div style={{ marginTop: 14, fontSize: 20, color: theme.textMuted }}>{caption}</div> : null}
        </div>
      )}
    </AbsoluteFill>
  );
};
