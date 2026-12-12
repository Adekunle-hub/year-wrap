import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import type { MediaForComposition } from "../types";
import type { SceneTheme } from "../theme";
import { MediaFrame } from "./MediaFrame";

/** Gentle emotional crossfade from media into a text reflection — or text-only when there's no media. */
export const Crossfade: React.FC<{
  media: MediaForComposition | undefined;
  caption?: string;
  voiceoverText?: string;
  theme: SceneTheme;
  durationInFrames: number;
}> = ({ media, caption, voiceoverText, theme, durationInFrames }) => {
  const frame = useCurrentFrame();
  const mediaOpacity = interpolate(frame, [0, durationInFrames * 0.5], [1, media ? 0.35 : 0], {
    extrapolateRight: "clamp",
  });
  const textOpacity = interpolate(frame, [durationInFrames * 0.25, durationInFrames * 0.5], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill style={{ background: theme.ink }}>
      {media ? (
        <AbsoluteFill style={{ opacity: mediaOpacity }}>
          <MediaFrame media={media} style={{ width: "100%", height: "100%" }} />
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill
        style={{
          alignItems: "center",
          justifyContent: "center",
          opacity: textOpacity,
          padding: "0 56px",
          textAlign: "center",
        }}
      >
        <div style={{ fontFamily: theme.displayFont, fontSize: 38, color: theme.text, lineHeight: 1.3 }}>
          {caption ?? voiceoverText}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
