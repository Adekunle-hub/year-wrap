import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "./MediaFrame";

/** Media scrolls past horizontally inside a filmstrip frame, sprocket holes included. */
export const FilmStrip: React.FC<{ media: MediaForComposition[]; durationInFrames: number }> = ({
  media,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const { width } = useVideoConfig();
  const tileWidth = width * 0.78;
  const totalWidth = tileWidth * Math.max(media.length, 1);
  const x = interpolate(frame, [0, durationInFrames], [0, -(totalWidth - width)], {
    extrapolateRight: "clamp",
  });

  const sprockets = Array.from({ length: 14 });

  return (
    <AbsoluteFill style={{ background: "#0a0a0a", justifyContent: "center" }}>
      <div style={{ position: "relative", height: "62%", overflow: "hidden" }}>
        <div style={{ display: "flex", height: "100%", transform: `translateX(${x}px)` }}>
          {media.map((m, i) => (
            <div key={m.id} style={{ width: tileWidth, height: "100%", flexShrink: 0, padding: "0 6px" }}>
              <MediaFrame media={m} style={{ width: "100%", height: "100%", border: "4px solid #000" }} />
            </div>
          ))}
        </div>
        {[0, 1].map((edge) => (
          <div
            key={edge}
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              [edge === 0 ? "left" : "right"]: 0,
              width: 22,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-around",
              background: "#000",
            }}
          >
            {sprockets.map((_, i) => (
              <div key={i} style={{ width: 10, height: 10, background: "#fff", margin: "0 auto", borderRadius: 2 }} />
            ))}
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};
