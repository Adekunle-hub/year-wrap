import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, random } from "remotion";
import type { MediaForComposition } from "../types";
import type { SceneTheme } from "../theme";
import { MediaFrame } from "./MediaFrame";

/** A grid of photos pops in tile-by-tile in a pseudo-random order — a dense "everything at once" overview device. */
export const PhotoWall: React.FC<{
  media: MediaForComposition[];
  theme: SceneTheme;
  seed: string;
}> = ({ media, theme, seed }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const items = media.slice(0, 9);
  const cols = 3;

  const order = items.map((_, i) => i).sort((a, b) => random(`${seed}-order-${a}`) - random(`${seed}-order-${b}`));
  const delayFor = (index: number) => order.indexOf(index) * 4;

  return (
    <AbsoluteFill style={{ background: theme.ink, display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 4, padding: 4 }}>
      {items.map((m, i) => {
        const s = spring({ frame: frame - delayFor(i), fps, config: { damping: 16 } });
        return (
          <div key={m.id} style={{ opacity: s, transform: `scale(${0.85 + s * 0.15})` }}>
            <MediaFrame media={m} style={{ width: "100%", height: "100%" }} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
