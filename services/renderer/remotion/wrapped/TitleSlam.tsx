import React from "react";
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "../components/MediaFrame";
import { DISPLAY, SANS, SERIF, usePx, type Pop } from "./style";
import { Flash, Marquee, PopBackground, Rise } from "./pieces";

const FLASH_FRAMES = 5;

/**
 * Opening: a burst of rapid photo flashes, then the year slams in digit by
 * digit over drifting colour, with the person's name above and tilted
 * ticker bands crossing the frame.
 */
export const TitleSlam: React.FC<{
  p: Pop;
  year: number;
  headline?: string | null;
  caption?: string | null;
  media: MediaForComposition[];
}> = ({ p, year, headline, caption, media }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const px = usePx();
  const flashes = media.filter((m) => m.mediaType !== "audio").slice(0, 4);
  const t0 = flashes.length * FLASH_FRAMES;
  const digits = String(year).split("");

  return (
    <AbsoluteFill>
      <PopBackground p={p} intensity={1.2} />

      {frame >= t0 && (
        <>
          <Marquee text={`${year} wrapped`} p={p} top={px(150)} rotate={-6} enterAt={t0 + 14} />
          <Marquee
            text="your year in pictures"
            p={p}
            top={px(1060)}
            rotate={5}
            speed={3}
            color={p.accent2}
            textColor={p.text}
            enterAt={t0 + 18}
          />

          <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", textAlign: "center" }}>
            {headline && (
              <Rise delay={t0 + 6} style={{ marginBottom: px(-10) }}>
                <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: px(92), color: p.text, lineHeight: 1.05 }}>{headline}</div>
              </Rise>
            )}

            <div style={{ display: "flex", lineHeight: 0.92 }}>
              {digits.map((d, i) => {
                const s = spring({ frame: frame - t0 - i * 3, fps, config: { damping: 11, mass: 0.7, stiffness: 140 } });
                return (
                  <span
                    key={i}
                    style={{
                      fontFamily: DISPLAY,
                      fontSize: px(290),
                      color: p.text,
                      display: "inline-block",
                      opacity: s > 0.02 ? 1 : 0,
                      transform: `scale(${interpolate(s, [0, 1], [2.6, 1])}) rotate(${interpolate(s, [0, 1], [i % 2 ? 12 : -12, 0])}deg)`,
                      textShadow: `${px(9)}px ${px(9)}px 0 ${i % 2 ? p.accent2 : p.accent}`,
                    }}
                  >
                    {d}
                  </span>
                );
              })}
            </div>

            <Rise delay={t0 + 16}>
              <div
                style={{
                  fontFamily: SANS,
                  fontWeight: 700,
                  fontSize: px(30),
                  letterSpacing: "0.32em",
                  textTransform: "uppercase",
                  color: p.accent,
                  marginTop: px(18),
                }}
              >
                {caption ?? "Wrapped"}
              </div>
            </Rise>
          </AbsoluteFill>
          <Sequence from={t0}>
            <Flash frames={6} strength={0.9} />
          </Sequence>
        </>
      )}

      {flashes.map((m, i) => (
        <Sequence key={m.id} from={i * FLASH_FRAMES} durationInFrames={FLASH_FRAMES}>
          <AbsoluteFill style={{ background: p.ink }}>
            <MediaFrame
              media={m}
              style={{
                width: "100%",
                height: "100%",
                filter: "contrast(1.25) saturate(1.3)",
                transform: `scale(${1.15 + (i % 2) * 0.1}) rotate(${i % 2 ? 3 : -3}deg)`,
              }}
            />
          </AbsoluteFill>
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
