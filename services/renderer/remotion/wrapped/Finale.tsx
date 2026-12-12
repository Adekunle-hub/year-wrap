import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "../components/MediaFrame";
import { DISPLAY, SANS, SERIF, usePx, type Pop } from "./style";
import { PopBackground, Rise } from "./pieces";

/**
 * Closing card: the person's photos fan out as prints and drift away,
 * then next year draws in as an outline and fills with colour.
 */
export const Finale: React.FC<{
  p: Pop;
  year: number;
  media: MediaForComposition[];
  headline?: string | null;
  caption?: string | null;
  durationInFrames: number;
}> = ({ p, year, media, headline, caption, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const px = usePx();
  const prints = media.filter((m) => m.mediaType !== "audio").slice(0, 5);
  const next = String(year + 1);

  const fill = interpolate(frame, [24, 50], [0, 100], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const yearIn = spring({ frame: frame - 14, fps, config: { damping: 16, mass: 0.8 } });
  const fadeOut = interpolate(frame, [durationInFrames - 14, durationInFrames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill>
      <PopBackground p={p} seed={5} />

      {prints.map((m, i) => {
        const s = spring({ frame: frame - i * 2, fps, config: { damping: 14 } });
        const angle = (i - (prints.length - 1) / 2) * 16;
        const spread = interpolate(frame, [0, durationInFrames], [0, 1]);
        const x = Math.sin((angle * Math.PI) / 180) * px(520) * spread;
        const y = -px(40) - Math.cos((angle * Math.PI) / 180) * px(200) * spread;
        return (
          <div
            key={`${m.id}-${i}`}
            style={{
              position: "absolute",
              left: "50%",
              top: px(280),
              width: px(230),
              height: px(290),
              marginLeft: -px(115),
              background: p.paper,
              padding: px(9),
              paddingBottom: px(36),
              boxShadow: `0 ${px(16)}px ${px(40)}px rgba(0,0,0,0.5)`,
              transform: `translate(${x}px, ${y}px) rotate(${angle * s}deg) scale(${interpolate(s, [0, 1], [0.2, 1]) * (1 - spread * 0.25)})`,
              opacity: interpolate(spread, [0.6, 1], [1, 0.35], { extrapolateLeft: "clamp" }),
            }}
          >
            <MediaFrame media={m} style={{ width: "100%", height: "100%" }} />
          </div>
        );
      })}

      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", textAlign: "center", paddingBottom: px(250) }}>
        <Rise delay={8}>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: px(32), letterSpacing: "0.4em", textTransform: "uppercase", color: p.text }}>
            {headline ?? "See you in"}
          </div>
        </Rise>
        <div
          style={{
            position: "relative",
            fontFamily: DISPLAY,
            fontSize: px(270),
            lineHeight: 1,
            transform: `scale(${interpolate(yearIn, [0, 1], [0.6, 1])})`,
            opacity: yearIn > 0.02 ? 1 : 0,
          }}
        >
          <span style={{ color: "transparent", WebkitTextStroke: `${px(3)}px ${p.accent}` }}>{next}</span>
          <span
            style={{
              position: "absolute",
              inset: 0,
              color: p.accent,
              clipPath: `inset(${100 - fill}% 0 0 0)`,
            }}
          >
            {next}
          </span>
        </div>
        {caption && (
          <Rise delay={30}>
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: px(48), color: p.text, marginTop: px(6) }}>{caption}</div>
          </Rise>
        )}
      </AbsoluteFill>

      <AbsoluteFill style={{ background: "#000", opacity: fadeOut }} />
    </AbsoluteFill>
  );
};
