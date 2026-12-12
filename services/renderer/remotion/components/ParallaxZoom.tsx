import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "./MediaFrame";

/** Slow Ken-Burns zoom/pan on a single hero photo or video. */
export const ParallaxZoom: React.FC<{ media: MediaForComposition | undefined; durationInFrames: number }> = ({
  media,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const scale = interpolate(frame, [0, durationInFrames], [1.05, 1.22]);
  const translateX = interpolate(frame, [0, durationInFrames], [0, -24]);

  return (
    <AbsoluteFill>
      <MediaFrame
        media={media}
        style={{ width: "100%", height: "100%", transform: `scale(${scale}) translateX(${translateX}px)` }}
      />
      <AbsoluteFill style={{ background: "linear-gradient(to top, rgba(0,0,0,0.55), rgba(0,0,0,0))" }} />
    </AbsoluteFill>
  );
};
