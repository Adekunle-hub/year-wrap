import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "../components/MediaFrame";
import { preferThumb } from "./MonthChapter";
import { DISPLAY, SANS, usePx, type Pop } from "./style";

/**
 * The person's own words (e.g. their plot twist), slammed onto a flat
 * colour field one word at a time, every third word boxed in contrast.
 * With a photo (the one they added for this story), it lands first as a
 * tilted print at the top and the words follow underneath.
 */
export const QuoteSlam: React.FC<{
  p: Pop;
  label?: string | null;
  text?: string | null;
  durationInFrames: number;
  media?: MediaForComposition[];
}> = ({ p, label, text, durationInFrames, media = [] }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const px = usePx();
  const words = (text ?? "").split(/\s+/).filter(Boolean);
  const per = Math.max(2, Math.min(6, Math.floor((durationInFrames - 30) / Math.max(words.length, 1))));
  const photo = media.find((m) => m.mediaType !== "audio");
  const sizeNoPhoto = words.length > 18 ? 58 : words.length > 10 ? 72 : 96;
  const size = photo ? Math.round(sizeNoPhoto * 0.72) : sizeNoPhoto;
  const land = spring({ frame, fps, config: { damping: 13, mass: 0.7, stiffness: 120 } });
  const wordsFrom = photo ? 10 : 4;

  return (
    <AbsoluteFill style={{ background: p.accent2, padding: `${px(photo ? 110 : 140)}px ${px(50)}px`, overflow: "hidden", justifyContent: "center" }}>
      {photo && (
        <div
          style={{
            alignSelf: "center",
            width: px(400),
            height: px(470),
            boxSizing: "border-box",
            background: p.paper,
            padding: px(10),
            borderRadius: px(8),
            boxShadow: `0 ${px(18)}px ${px(44)}px rgba(0,0,0,0.4)`,
            marginBottom: px(46),
            transform: `translateY(${interpolate(land, [0, 1], [px(-220), 0])}px) rotate(${interpolate(land, [0, 1], [-14, -3])}deg) scale(${interpolate(frame, [0, durationInFrames], [1, 1.04])})`,
            opacity: land > 0.02 ? 1 : 0,
          }}
        >
          <MediaFrame media={preferThumb(photo)} style={{ width: "100%", height: "100%", borderRadius: px(4) }} />
        </div>
      )}
      <div
        style={{
          fontFamily: SANS,
          fontWeight: 700,
          fontSize: px(26),
          letterSpacing: "0.3em",
          textTransform: "uppercase",
          color: p.ink,
          marginBottom: px(30),
        }}
      >
        {label ?? "The plot twist"}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: `${px(8)}px ${px(18)}px`, alignContent: "flex-start" }}>
        {words.map((w, i) => {
          const s = spring({ frame: frame - wordsFrom - i * per, fps, config: { damping: 11, mass: 0.5, stiffness: 170 } });
          const boxed = i % 3 === 1;
          return (
            <span
              key={i}
              style={{
                fontFamily: DISPLAY,
                fontSize: px(size),
                lineHeight: 1.05,
                textTransform: "uppercase",
                color: boxed ? p.accent2 : p.ink,
                background: boxed ? p.ink : "transparent",
                padding: boxed ? `0 ${px(10)}px` : 0,
                display: "inline-block",
                transform: `scale(${interpolate(s, [0, 1], [1.5, 1])}) rotate(${boxed ? -2 : 0}deg)`,
                opacity: s > 0.02 ? 1 : 0,
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
