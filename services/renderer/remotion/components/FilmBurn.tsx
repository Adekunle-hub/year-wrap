import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "./MediaFrame";

/** Vintage warm light-leak / film-burn wash over the media, strongest at the edges of the scene. */
export const FilmBurn: React.FC<{ media: MediaForComposition | undefined; durationInFrames: number }> = ({
  media,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const burnOpacity = interpolate(
    frame,
    [0, durationInFrames * 0.25, durationInFrames * 0.75, durationInFrames],
    [0.85, 0.15, 0.15, 0.85],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );

  return (
    <AbsoluteFill>
      <MediaFrame media={media} style={{ width: "100%", height: "100%" }} />
      <AbsoluteFill
        style={{
          opacity: burnOpacity,
          mixBlendMode: "screen",
          background:
            "radial-gradient(circle at 15% 20%, rgba(255,160,60,0.9), transparent 55%), radial-gradient(circle at 85% 80%, rgba(255,90,30,0.7), transparent 50%)",
        }}
      />
    </AbsoluteFill>
  );
};
