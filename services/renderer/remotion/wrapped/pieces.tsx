import React from "react";
import { AbsoluteFill, Img, interpolate, random, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MediaForComposition } from "../types";
import { DISPLAY, rgba, usePx, type Pop } from "./style";

/**
 * The same as `radial-gradient(circle at ${x}% ${y}%, ${color} 0%, transparent ${reachPct}%)`
 * over the whole frame, drawn as a layer centred on the glow. Rendering in
 * the visitor's browser (@remotion/web-renderer) only draws radial gradients
 * centred on their element, so an off-centre one would be dropped.
 */
export const Glow: React.FC<{ x: number; y: number; color: string; reachPct: number; style?: React.CSSProperties }> = ({ x, y, color, reachPct, style }) => {
  const { width, height } = useVideoConfig();
  const cx = (x / 100) * width;
  const cy = (y / 100) * height;
  // CSS's default size: the distance to the frame's farthest corner.
  const reach = Math.max(Math.hypot(cx, cy), Math.hypot(width - cx, cy), Math.hypot(cx, height - cy), Math.hypot(width - cx, height - cy));
  // A square whose own farthest corner is `reach` away from its centre.
  const side = reach * Math.SQRT2;
  return (
    <div
      style={{
        position: "absolute",
        left: cx - side / 2,
        top: cy - side / 2,
        width: side,
        height: side,
        background: `radial-gradient(circle, ${color} 0%, transparent ${reachPct}%)`,
        ...style,
      }}
    />
  );
};

/** Dark gradient with two slow-drifting colour glows. */
export const PopBackground: React.FC<{ p: Pop; seed?: number; intensity?: number }> = ({ p, seed = 0, intensity = 1 }) => {
  const frame = useCurrentFrame();
  const t = frame / 30 + seed * 3.1;
  const x1 = 28 + Math.sin(t * 0.7) * 18;
  const y1 = 22 + Math.cos(t * 0.5) * 12;
  const x2 = 72 + Math.cos(t * 0.6) * 18;
  const y2 = 78 + Math.sin(t * 0.8) * 12;
  const a1 = Math.round(0x50 * intensity) / 255;
  const a2 = Math.round(0x40 * intensity) / 255;
  // One gradient per layer: rendering in the visitor's browser
  // (@remotion/web-renderer) draws only one background gradient per element,
  // and only centred radial ones (see Glow).
  return (
    <AbsoluteFill style={{ background: `linear-gradient(165deg, ${p.bg} 0%, ${p.bg2} 100%)`, overflow: "hidden" }}>
      <Glow x={x2} y={y2} color={rgba(p.accent2, a2)} reachPct={52} />
      <Glow x={x1} y={y1} color={rgba(p.accent, a1)} reachPct={48} />
    </AbsoluteFill>
  );
};

/** Blurred, darkened full-bleed copy of a photo, used as a backdrop behind a framed photo. */
export const BlurredBackdrop: React.FC<{ media: MediaForComposition | undefined; p: Pop; dim?: number }> = ({ media, p, dim = 0.5 }) => {
  const px = usePx();
  if (!media?.url || media.mediaType !== "image") return <PopBackground p={p} />;
  return (
    <AbsoluteFill style={{ background: p.bg, overflow: "hidden" }}>
      {/* Blur a quarter-size copy of the thumbnail and scale it up: looks the
          same as blurring the full photo, at a fraction of the cost. */}
      <Img
        src={media.thumbnailUrl || media.url}
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "25%",
          height: "25%",
          objectFit: "cover",
          transformOrigin: "0 0",
          transform: "scale(4) scale(1.25) translate(-10%, -10%)",
          filter: `blur(${px(9)}px) saturate(1.4) brightness(${dim})`,
        }}
      />
      <AbsoluteFill style={{ background: `linear-gradient(180deg, ${rgba(p.bg, 0x99 / 255)} 0%, transparent 35%, transparent 65%, ${rgba(p.bg, 0xcc / 255)} 100%)` }} />
    </AbsoluteFill>
  );
};

/** Text that rises into view from behind an invisible mask line. */
export const Rise: React.FC<{ delay?: number; children: React.ReactNode; style?: React.CSSProperties; distance?: number }> = ({
  delay = 0,
  children,
  style,
  distance = 110,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 18, mass: 0.7 } });
  return (
    <div style={{ overflow: "hidden", ...style }}>
      <div style={{ transform: `translateY(${interpolate(s, [0, 1], [distance, 0])}%)`, opacity: s > 0.01 ? 1 : 0 }}>{children}</div>
    </div>
  );
};

/** A tilted colour band with text scrolling along it, the "ticker tape" look. */
export const Marquee: React.FC<{
  text: string;
  p: Pop;
  top: number;
  rotate: number;
  speed?: number;
  color?: string;
  textColor?: string;
  enterAt?: number;
}> = ({ text, p, top, rotate, speed = 4, color, textColor, enterAt = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const px = usePx();
  const enter = spring({ frame: frame - enterAt, fps, config: { damping: 20 } });
  // Scenes are a few seconds long, so a long repeated line never needs to wrap.
  const shift = px(frame * speed);
  const line = Array.from({ length: 14 }, () => text).join("  •  ");
  return (
    <div
      style={{
        position: "absolute",
        left: -px(200),
        right: -px(200),
        top,
        transform: `rotate(${rotate}deg) translateX(${interpolate(enter, [0, 1], [rotate > 0 ? 120 : -120, 0])}%)`,
        background: color ?? p.accent,
        padding: `${px(10)}px 0`,
        overflow: "hidden",
        whiteSpace: "nowrap",
        boxShadow: `0 ${px(10)}px ${px(30)}px rgba(0,0,0,0.35)`,
      }}
    >
      <div
        style={{
          fontFamily: DISPLAY,
          fontSize: px(40),
          lineHeight: 1,
          letterSpacing: "0.04em",
          color: textColor ?? p.ink,
          transform: `translateX(${rotate > 0 ? -shift : shift - px(1600)}px)`,
          textTransform: "uppercase",
        }}
      >
        {line}
      </div>
    </div>
  );
};

/** One-shot white flash, used to punch each cut. */
export const Flash: React.FC<{ frames?: number; strength?: number }> = ({ frames = 4, strength = 0.85 }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, frames], [strength, 0], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "#fff", opacity, pointerEvents: "none" }} />;
};

/** Deterministic confetti burst falling from the top of the frame. */
export const ConfettiBurst: React.FC<{ p: Pop; startAt?: number; count?: number; seed?: string }> = ({
  p,
  startAt = 0,
  count = 60,
  seed = "confetti",
}) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const px = usePx();
  const t = frame - startAt;
  if (t < 0) return null;
  const colors = [p.accent, p.accent2, p.paper, p.text];
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {Array.from({ length: count }, (_, i) => {
        const r = (k: string) => random(`${seed}-${i}-${k}`);
        const x0 = width * (0.5 + (r("x") - 0.5) * 0.3);
        const vx = (r("vx") - 0.5) * px(26);
        const vy = -px(18) - r("vy") * px(22);
        const g = px(1.1);
        const x = x0 + vx * t;
        const y = height * 0.45 + vy * t + 0.5 * g * t * t;
        const rot = r("rot") * 360 + t * (r("spin") * 20 - 10);
        const w = px(10 + r("w") * 12);
        if (y > height + 40) return null;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              width: w,
              height: w * 0.45,
              background: colors[i % colors.length],
              transform: `rotate(${rot}deg)`,
              borderRadius: px(2),
            }}
          />
        );
      })}
    </AbsoluteFill>
  );
};

/** Animates a number from 0 to `to` with an ease-out curve. */
export function useCountUp(to: number, startAt: number, duration: number): number {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [startAt, startAt + duration], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const eased = 1 - Math.pow(1 - progress, 3);
  return Math.round(to * eased);
}
