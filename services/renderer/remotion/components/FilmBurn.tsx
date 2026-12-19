import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";
import { Glow } from "../wrapped/pieces";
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
      {/* One centred gradient per layer, for rendering in the visitor's browser (see Glow). */}
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <Glow x={85} y={80} color="rgba(255,90,30,0.7)" reachPct={50} style={{ opacity: burnOpacity, mixBlendMode: "screen" }} />
        <Glow x={15} y={20} color="rgba(255,160,60,0.9)" reachPct={55} style={{ opacity: burnOpacity, mixBlendMode: "screen" }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
