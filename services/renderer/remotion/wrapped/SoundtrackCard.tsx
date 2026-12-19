import React from "react";
import { AbsoluteFill, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Soundtrack } from "../types";
import { DISPLAY, SANS, SERIF, rgba, usePx, type Pop } from "./style";
import { PopBackground, Rise } from "./pieces";

/**
 * "This year sounded like…": the person's song pick as a record sleeve,
 * the vinyl sliding out and spinning, title and artist, and a little
 * equaliser. Metadata only: the movie never carries Spotify audio (their
 * terms forbid it); web pages play the track beside the video instead.
 */
export const SoundtrackCard: React.FC<{ p: Pop; soundtrack: Soundtrack | null | undefined; headline?: string | null }> = ({
  p,
  soundtrack,
  headline,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const px = usePx();
  if (!soundtrack) return <PopBackground p={p} />;

  const cover = soundtrack.imageUrl ?? null;
  const sleeve = spring({ frame: frame - 4, fps, config: { damping: 13, mass: 0.8 } });
  const vinyl = spring({ frame: frame - 14, fps, config: { damping: 18, mass: 1 } });
  const size = px(430);
  const title = soundtrack.title;
  const titleSize = px(title.length <= 12 ? 104 : title.length <= 22 ? 82 : title.length <= 36 ? 62 : 48);

  return (
    <AbsoluteFill style={{ background: p.bg }}>
      {cover ? (
        <AbsoluteFill>
          <Img
            src={cover}
            style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scale(1.3)", filter: `blur(${px(40)}px) saturate(1.5) brightness(0.45)` }}
          />
          <AbsoluteFill style={{ background: `linear-gradient(180deg, ${rgba(p.bg, 0xaa / 255)} 0%, transparent 40%, ${rgba(p.bg, 0xee / 255)} 100%)` }} />
        </AbsoluteFill>
      ) : (
        <PopBackground p={p} seed={5} />
      )}

      <AbsoluteFill style={{ alignItems: "center" }}>
        <Rise delay={0} style={{ position: "absolute", top: px(150) }}>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: px(26), letterSpacing: "0.32em", color: p.accent }}>
            {(headline || "Soundtrack of the year").toUpperCase()}
          </div>
        </Rise>

        {/* Vinyl slides out from behind the sleeve and spins. */}
        <div
          style={{
            position: "absolute",
            top: px(250) + size * 0.04,
            left: "50%",
            width: size * 0.92,
            height: size * 0.92,
            marginLeft: -size / 2 + interpolate(vinyl, [0, 1], [size * 0.04, size * 0.42]),
            borderRadius: "50%",
            background: "#1d1d1d",
            overflow: "hidden",
            boxShadow: `0 ${px(20)}px ${px(50)}px rgba(0,0,0,0.5)`,
            transform: `rotate(${frame * 6}deg)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {/* Grooves: dark rings 3px wide every 5px, drawn as SVG (rendering in
              the visitor's browser can't draw repeating gradients). */}
          <svg width={size * 0.92} height={size * 0.92} style={{ position: "absolute", inset: 0 }}>
            {Array.from({ length: Math.ceil((size * 0.46) / px(5)) }, (_, i) => (
              <circle key={i} cx={size * 0.46} cy={size * 0.46} r={i * px(5) + px(1.5)} fill="none" stroke="#111" strokeWidth={px(3)} />
            ))}
          </svg>
          <div
            style={{
              position: "relative",
              width: size * 0.34,
              height: size * 0.34,
              borderRadius: "50%",
              overflow: "hidden",
              background: p.accent,
              border: `${px(4)}px solid #0b0b0b`,
            }}
          >
            {cover && <Img src={cover} style={{ width: "100%", height: "100%", objectFit: "cover" }} />}
          </div>
        </div>

        {/* The sleeve (album cover). */}
        <div
          style={{
            position: "absolute",
            top: px(250),
            left: "50%",
            width: size,
            height: size,
            marginLeft: -size / 2 - interpolate(vinyl, [0, 1], [0, size * 0.16]),
            transform: `scale(${interpolate(sleeve, [0, 1], [0.6, 1])}) rotate(${interpolate(sleeve, [0, 1], [-10, -3])}deg)`,
            opacity: sleeve,
            boxShadow: `0 ${px(28)}px ${px(70)}px rgba(0,0,0,0.6)`,
            background: cover ? "#000" : `linear-gradient(135deg, ${p.accent}, ${p.accent2})`,
            overflow: "hidden",
          }}
        >
          {cover ? (
            <Img src={cover} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <div style={{ fontFamily: DISPLAY, fontSize: px(120), color: p.ink, padding: px(30), lineHeight: 0.9 }}>♪</div>
          )}
        </div>

        <div style={{ position: "absolute", top: px(760), width: "100%", padding: `0 ${px(60)}px`, textAlign: "center" }}>
          <Rise delay={18}>
            <div style={{ fontFamily: DISPLAY, fontSize: titleSize, lineHeight: 0.95, color: p.text, textTransform: "uppercase" }}>{title}</div>
          </Rise>
          {soundtrack.artist && (
            <Rise delay={24} style={{ marginTop: px(14) }}>
              <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: px(52), color: p.accent }}>{soundtrack.artist}</div>
            </Rise>
          )}
        </div>

        {/* Equaliser + where to hear it. */}
        <div
          style={{
            position: "absolute",
            top: px(1060),
            display: "flex",
            alignItems: "center",
            gap: px(22),
            opacity: interpolate(frame, [28, 36], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
          }}
        >
          <div style={{ display: "flex", alignItems: "flex-end", gap: px(6), height: px(44) }}>
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                style={{
                  width: px(9),
                  borderRadius: px(3),
                  background: p.accent,
                  height: px(12 + 30 * Math.abs(Math.sin(frame / (3 + i * 0.7) + i * 1.3))),
                }}
              />
            ))}
          </div>
          <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: px(24), letterSpacing: "0.14em", color: p.muted }}>LISTEN ON SPOTIFY</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
