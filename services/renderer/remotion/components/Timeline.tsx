import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import type { MediaForComposition } from "../types";
import type { SceneTheme } from "../theme";
import { MediaFrame } from "./MediaFrame";

/** A horizontal timeline track of thumbnails sweeps left to right, for a chronological "where it began"-style montage. */
export const Timeline: React.FC<{
  media: MediaForComposition[];
  theme: SceneTheme;
  durationInFrames: number;
}> = ({ media, theme, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items = media.slice(0, 8);
  const trackWidth = items.length * 260;
  const progress = interpolate(frame, [fps * 0.3, durationInFrames - fps * 0.3], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const translateX = -progress * Math.max(0, trackWidth - 720);

  return (
    <AbsoluteFill style={{ background: theme.ink, justifyContent: "center" }}>
      <div style={{ position: "relative", height: 4, background: theme.textMuted, opacity: 0.4, margin: "0 40px" }} />
      <div
        style={{
          position: "absolute",
          left: 40,
          top: "50%",
          display: "flex",
          gap: 20,
          transform: `translate(${translateX}px, -50%)`,
        }}
      >
        {items.map((m, i) => (
          <div key={m.id} style={{ width: 240, height: 320, position: "relative" }}>
            <MediaFrame media={m} style={{ width: "100%", height: "100%", borderRadius: 6 }} />
            <div
              style={{
                position: "absolute",
                bottom: -18,
                left: "50%",
                width: 10,
                height: 10,
                borderRadius: "50%",
                background: theme.accent,
                transform: "translateX(-50%)",
              }}
            />
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
