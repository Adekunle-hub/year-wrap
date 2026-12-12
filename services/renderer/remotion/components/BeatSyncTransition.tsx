import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "./MediaFrame";

/** Cycles through media on a fixed beat interval with a white-flash hard cut, for high-energy scenes. */
export const BeatSyncTransition: React.FC<{ media: MediaForComposition[]; beatFrames?: number }> = ({
  media,
  beatFrames = 12,
}) => {
  const frame = useCurrentFrame();
  if (media.length === 0) return <AbsoluteFill style={{ background: "#000" }} />;

  const index = Math.floor(frame / beatFrames) % media.length;
  const framesIntoBeat = frame % beatFrames;
  const flash = interpolate(framesIntoBeat, [0, 2, 6], [1, 0, 0], { extrapolateRight: "clamp" });
  const scale = interpolate(framesIntoBeat, [0, beatFrames], [1.1, 1]);

  return (
    <AbsoluteFill>
      <MediaFrame media={media[index]} style={{ width: "100%", height: "100%", transform: `scale(${scale})` }} />
      <AbsoluteFill style={{ background: "#fff", opacity: flash }} />
    </AbsoluteFill>
  );
};
