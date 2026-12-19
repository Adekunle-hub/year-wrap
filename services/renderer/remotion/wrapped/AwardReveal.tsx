import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "../components/MediaFrame";
import { DISPLAY, SANS, SERIF, usePx, type Pop } from "./style";
import { ConfettiBurst, PopBackground } from "./pieces";

const BADGE_AT = 26;

/**
 * Slowly turning sunburst behind the badge: 9-degree rays every 22 degrees
 * around (50%, 38%). Drawn as SVG wedges rather than a repeating conic
 * gradient, which rendering in the visitor's browser can't draw.
 */
const Rays: React.FC<{ color: string; rotation: number }> = ({ color, rotation }) => {
  const { width, height } = useVideoConfig();
  const cx = width / 2;
  const cy = height * 0.38;
  const r = Math.hypot(width, height);
  const point = (deg: number) => {
    const a = ((deg + rotation) * Math.PI) / 180; // 0deg points up, clockwise, as in CSS
    return `${(cx + r * Math.sin(a)).toFixed(1)} ${(cy - r * Math.cos(a)).toFixed(1)}`;
  };
  const wedges: string[] = [];
  for (let start = 0; start < 360; start += 22) {
    wedges.push(`M${cx} ${cy}L${point(start)}L${point(Math.min(start + 9, 360))}Z`);
  }
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ position: "absolute", inset: 0 }}>
      <path d={wedges.join("")} fill={color} fillOpacity={0x55 / 255} />
    </svg>
  );
};

/**
 * "And the award goes to…": a build-up line, then a spinning medal badge
 * around one of the person's photos, the award title slamming in, and
 * confetti.
 */
export const AwardReveal: React.FC<{
  p: Pop;
  year: number;
  media: MediaForComposition[];
  headline?: string | null;
  caption?: string | null;
}> = ({ p, year, media, headline, caption }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const px = usePx();
  const photo = media.find((m) => m.mediaType === "image") ?? media[0];

  const intro = "And the award goes to…".split(" ");
  const introOut = interpolate(frame, [BADGE_AT - 4, BADGE_AT + 6], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const badge = spring({ frame: frame - BADGE_AT, fps, config: { damping: 10, mass: 0.8, stiffness: 120 } });
  const title = spring({ frame: frame - BADGE_AT - 8, fps, config: { damping: 12, mass: 0.7 } });
  const cap = spring({ frame: frame - BADGE_AT - 18, fps, config: { damping: 20 } });
  const ring = `OFFICIAL • ${year} • AWARD • OFFICIAL • ${year} • AWARD • `;
  const size = px(330);

  return (
    <AbsoluteFill>
      <PopBackground p={p} seed={2} />

      <AbsoluteFill style={{ opacity: interpolate(badge, [0, 1], [0, 0.55]) }}>
        <Rays color={p.accent} rotation={frame * 1.2} />
      </AbsoluteFill>

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", opacity: introOut }}>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: `0 ${px(18)}px`, padding: `0 ${px(60)}px` }}>
          {intro.map((w, i) => (
            <span
              key={i}
              style={{
                fontFamily: SERIF,
                fontStyle: "italic",
                fontSize: px(84),
                color: p.text,
                opacity: interpolate(frame, [i * 4, i * 4 + 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
              }}
            >
              {w}
            </span>
          ))}
        </div>
      </AbsoluteFill>

      {frame >= BADGE_AT && (
        <AbsoluteFill style={{ alignItems: "center" }}>
          <div
            style={{
              position: "absolute",
              top: px(250),
              width: size + px(120),
              height: size + px(120),
              transform: `scale(${badge}) rotate(${interpolate(badge, [0, 1], [-90, 0])}deg)`,
            }}
          >
            <svg viewBox="0 0 200 200" style={{ position: "absolute", inset: 0, transform: `rotate(${frame * 1.5}deg)` }}>
              <defs>
                <path id="award-ring" d="M100,100 m-88,0 a88,88 0 1,1 176,0 a88,88 0 1,1 -176,0" />
              </defs>
              <text style={{ fontFamily: SANS, fontWeight: 700, fontSize: 13, letterSpacing: 3 }} fill={p.accent}>
                <textPath href="#award-ring">{ring}</textPath>
              </text>
            </svg>
            <div
              style={{
                position: "absolute",
                left: px(60),
                top: px(60),
                width: size,
                height: size,
                borderRadius: "50%",
                overflow: "hidden",
                border: `${px(10)}px solid ${p.accent}`,
                boxShadow: `0 0 0 ${px(6)}px ${p.ink}, 0 ${px(20)}px ${px(60)}px rgba(0,0,0,0.6)`,
                background: p.bg2,
              }}
            >
              <MediaFrame media={photo} style={{ width: "100%", height: "100%" }} />
            </div>
          </div>

          <div style={{ position: "absolute", top: px(760), left: px(40), right: px(40), textAlign: "center" }}>
            <div
              style={{
                fontFamily: DISPLAY,
                fontSize: px(104),
                lineHeight: 0.98,
                textTransform: "uppercase",
                color: p.text,
                transform: `scale(${interpolate(title, [0, 1], [1.9, 1])})`,
                opacity: title > 0.02 ? 1 : 0,
                textShadow: `${px(6)}px ${px(6)}px 0 ${p.accent2}`,
              }}
            >
              {headline ?? "Main character of the year"}
            </div>
            {caption && (
              <div
                style={{
                  fontFamily: SERIF,
                  fontStyle: "italic",
                  fontSize: px(46),
                  color: p.accent,
                  marginTop: px(22),
                  opacity: cap,
                  transform: `translateY(${interpolate(cap, [0, 1], [px(30), 0])}px)`,
                }}
              >
                {caption}
              </div>
            )}
          </div>
        </AbsoluteFill>
      )}

      <ConfettiBurst p={p} startAt={BADGE_AT + 6} seed="award" />
    </AbsoluteFill>
  );
};
