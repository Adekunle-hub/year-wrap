import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, spring } from "remotion";
import type { MediaForComposition } from "../types";
import type { SceneTheme } from "../theme";
import { MediaFrame } from "./MediaFrame";

/** Slow Ken-Burns reveal from black into the first key photo/video — the opening-scene device. */
export const CinematicReveal: React.FC<{
  media: MediaForComposition | undefined;
  headline?: string | null;
  theme: SceneTheme;
}> = ({ media, headline, theme }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const revealIn = interpolate(frame, [0, fps * 1.5], [0, 1], { extrapolateRight: "clamp" });
  const scale = interpolate(frame, [0, fps * 6], [1.1, 1.0], { extrapolateRight: "clamp" });
  const textIn = spring({ frame: frame - fps * 0.8, fps, config: { damping: 16 } });

  return (
    <AbsoluteFill style={{ background: theme.ink }}>
      <AbsoluteFill style={{ opacity: revealIn, transform: `scale(${scale})` }}>
        <MediaFrame media={media} style={{ width: "100%", height: "100%" }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: `rgba(0,0,0,${0.35 * (1 - revealIn * 0.4)})` }} />
      {headline ? (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-end", paddingBottom: 90 }}>
          <div
            style={{
              fontFamily: theme.displayFont,
              fontSize: 46,
              fontWeight: 700,
              color: theme.text,
              textAlign: "center",
              padding: "0 36px",
              opacity: textIn,
              transform: `translateY(${(1 - textIn) * 24}px)`,
            }}
          >
            {headline}
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
