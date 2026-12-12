import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "../components/MediaFrame";
import { DISPLAY, SANS, SERIF, usePx, type Pop } from "./style";
import { PopBackground, Rise } from "./pieces";

/** Small tiles don't need the full-size upload: use the 480px thumbnail when there is one. */
export function preferThumb(m: MediaForComposition): MediaForComposition {
  return m.mediaType === "image" && m.thumbnailUrl ? { ...m, url: m.thumbnailUrl } : m;
}

// Deterministic jitter per tile, so a re-render draws the same collage.
function jitter(seed: number): number {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * One busy month at a glance: the month name slams in, then several of its
 * photos land as tilted prints in a loose grid. Used when someone uploads
 * many photos, so a month reads as "full" instead of flashing by one photo
 * at a time.
 */
export const MonthChapter: React.FC<{
  p: Pop;
  media: MediaForComposition[];
  headline?: string | null;
  caption?: string | null;
  durationInFrames: number;
  index?: number;
}> = ({ p, media, headline, caption, durationInFrames, index = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const px = usePx();
  const items = media.filter((m) => m.mediaType !== "audio").slice(0, 9).map(preferThumb);
  if (items.length === 0) return null;

  const cols = items.length === 1 ? 1 : items.length <= 4 ? 2 : 3;
  const rows = Math.ceil(items.length / cols);
  const areaW = 640;
  const areaH = 780;
  const gap = 18;
  const cellW = (areaW - gap * (cols - 1)) / cols;
  const cellH = Math.min(cellW * 1.25, (areaH - gap * (rows - 1)) / rows);
  const gridW = cellW * cols + gap * (cols - 1);
  const gridH = cellH * rows + gap * (rows - 1);
  const drift = interpolate(frame, [0, durationInFrames], [1, 1.06]);
  const accent = index % 2 === 0 ? p.accent : p.accent2;

  return (
    <AbsoluteFill style={{ background: p.bg, overflow: "hidden" }}>
      <PopBackground p={p} seed={index + 3} intensity={0.6} />

      <div style={{ position: "absolute", top: px(96), left: px(44), right: px(44) }}>
        <Rise delay={0} distance={120}>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: px(22), letterSpacing: "0.32em", color: p.muted }}>MONTH BY MONTH</div>
        </Rise>
        <Rise delay={3} distance={110}>
          <div style={{ fontFamily: DISPLAY, fontSize: px(150), lineHeight: 0.95, textTransform: "uppercase", color: accent, marginTop: px(6) }}>
            {headline ?? ""}
          </div>
        </Rise>
        {caption && (
          <Rise delay={8} distance={110}>
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: px(46), color: p.text, marginTop: px(2) }}>{caption}</div>
          </Rise>
        )}
      </div>

      <div
        style={{
          position: "absolute",
          left: px((720 - gridW) / 2),
          top: px(420 + (areaH - gridH) / 2),
          width: px(gridW),
          height: px(gridH),
          // Wrapping row, centred: a short last row (e.g. 7 photos in 3 columns) sits in the middle.
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          alignContent: "center",
          gap: px(gap),
          transform: `scale(${drift})`,
        }}
      >
        {items.map((m, i) => {
          const land = spring({ frame: frame - 6 - i * 2, fps, config: { damping: 14, mass: 0.6, stiffness: 140 } });
          const tilt = (jitter(i + index * 17) - 0.5) * 9;
          const fromY = 260 + jitter(i * 3 + 1) * 120;
          return (
            <div
              key={`${m.id}-${i}`}
              style={{
                width: px(cellW),
                height: px(cellH),
                boxSizing: "border-box",
                background: p.paper,
                padding: px(7),
                borderRadius: px(6),
                boxShadow: `0 ${px(8)}px ${px(14)}px rgba(0,0,0,0.45)`,
                transform: `translateY(${interpolate(land, [0, 1], [px(fromY), 0])}px) rotate(${interpolate(land, [0, 1], [tilt * 3, tilt])}deg) scale(${interpolate(land, [0, 1], [1.25, 1])})`,
                opacity: land > 0.02 ? 1 : 0,
              }}
            >
              <MediaFrame media={m} style={{ width: "100%", height: "100%", borderRadius: px(3) }} />
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
