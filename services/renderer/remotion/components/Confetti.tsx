import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, random, interpolate } from "remotion";

const COLORS = ["#f5b942", "#ff5fa2", "#7df9ff", "#4ade80", "#ffffff"];

/** Lightweight celebratory confetti overlay, deterministic per-piece via Remotion's seeded random. */
export const Confetti: React.FC<{ pieceCount?: number }> = ({ pieceCount = 40 }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: pieceCount }).map((_, i) => {
        const seed = `confetti-${i}`;
        const startX = random(`${seed}-x`) * width;
        const fallSpeed = 2 + random(`${seed}-speed`) * 3;
        const y = ((frame * fallSpeed + random(`${seed}-offset`) * height) % (height + 40)) - 20;
        const sway = Math.sin(frame / 10 + i) * 18;
        const size = 6 + random(`${seed}-size`) * 8;
        const rotation = frame * (2 + random(`${seed}-rot`) * 4);
        const opacity = interpolate(y, [0, 40, height - 40, height], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: startX + sway,
              top: y,
              width: size,
              height: size * 1.6,
              background: COLORS[i % COLORS.length],
              opacity,
              transform: `rotate(${rotation}deg)`,
              borderRadius: 2,
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};
