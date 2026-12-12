import React from "react";
import { AbsoluteFill, useCurrentFrame, spring, useVideoConfig } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "./MediaFrame";

/** 2-4 media tiles side by side, each easing in on its own stagger. */
export const SplitScreenMontage: React.FC<{ media: MediaForComposition[] }> = ({ media }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const tiles = media.slice(0, 4);
  const cols = tiles.length <= 1 ? 1 : tiles.length === 2 ? 2 : tiles.length === 3 ? 3 : 2;
  const rows = Math.ceil(tiles.length / cols);

  return (
    <AbsoluteFill
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gridTemplateRows: `repeat(${rows}, 1fr)`,
        gap: 4,
        background: "#000",
      }}
    >
      {tiles.map((m, i) => {
        const s = spring({ frame: frame - i * 5, fps, config: { damping: 16 } });
        return (
          <div key={m.id} style={{ overflow: "hidden", opacity: s, transform: `scale(${0.9 + s * 0.1})` }}>
            <MediaFrame media={m} style={{ width: "100%", height: "100%" }} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
