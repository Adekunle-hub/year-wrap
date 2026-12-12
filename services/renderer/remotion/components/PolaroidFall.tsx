import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, random } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "./MediaFrame";

/** Polaroid-style photos tumble in and settle into a loosely scattered stack. */
export const PolaroidFall: React.FC<{ media: MediaForComposition[]; seed: string }> = ({ media, seed }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  return (
    <AbsoluteFill>
      {media.slice(0, 6).map((m, i) => {
        const delay = i * 6;
        const localFrame = Math.max(0, frame - delay);
        const fall = spring({ frame: localFrame, fps, config: { damping: 14, mass: 0.8 } });
        const rotation = (random(`${seed}-rot-${i}`) - 0.5) * 40;
        const targetX = width * (0.18 + 0.64 * random(`${seed}-x-${i}`));
        const targetY = height * (0.25 + 0.5 * random(`${seed}-y-${i}`));
        const y = -200 + fall * (targetY + 200);
        return (
          <div
            key={m.id}
            style={{
              position: "absolute",
              left: targetX - 110,
              top: y - 130,
              width: 220,
              height: 260,
              background: "#fff",
              padding: 12,
              boxShadow: "0 20px 40px rgba(0,0,0,0.45)",
              transform: `rotate(${rotation * fall}deg)`,
            }}
          >
            <MediaFrame media={m} style={{ width: "100%", height: 200 }} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
