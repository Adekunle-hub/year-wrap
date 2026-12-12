import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, spring, random } from "remotion";
import type { MediaForComposition } from "../types";
import type { SceneTheme } from "../theme";
import { MediaFrame } from "./MediaFrame";

/** Nostalgic scrapbook layout: tilted photos with washi-tape accents and a handwritten-style caption. */
export const Scrapbook: React.FC<{ media: MediaForComposition[]; caption?: string; theme: SceneTheme; seed: string }> = ({
  media,
  caption,
  theme,
  seed,
}) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  return (
    <AbsoluteFill style={{ background: theme.paper }}>
      {media.slice(0, 5).map((m, i) => {
        const s = spring({ frame: frame - i * 6, fps, config: { damping: 14 } });
        const rotation = (random(`${seed}-rot-${i}`) - 0.5) * 24;
        const left = width * (0.08 + 0.7 * random(`${seed}-x-${i}`));
        const top = height * (0.12 + 0.55 * random(`${seed}-y-${i}`));
        return (
          <div
            key={m.id}
            style={{
              position: "absolute",
              left,
              top,
              width: 200,
              height: 240,
              background: "#fff",
              padding: 10,
              boxShadow: "0 10px 24px rgba(0,0,0,0.25)",
              transform: `rotate(${rotation}deg) scale(${s})`,
              opacity: s,
            }}
          >
            <div
              style={{
                position: "absolute",
                top: -14,
                left: "50%",
                transform: "translateX(-50%) rotate(-3deg)",
                width: 70,
                height: 26,
                background: "rgba(217,138,61,0.65)",
              }}
            />
            <MediaFrame media={m} style={{ width: "100%", height: 180 }} />
          </div>
        );
      })}
      {caption ? (
        <div
          style={{
            position: "absolute",
            bottom: 60,
            left: 0,
            right: 0,
            textAlign: "center",
            fontFamily: theme.displayFont,
            fontSize: 44,
            color: "#3a2c1a",
          }}
        >
          {caption}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
