import React from "react";
import { AbsoluteFill, Sequence, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "../components/MediaFrame";
import { DISPLAY, SANS, SERIF, pad2, parseCapture, usePx, type Pop } from "./style";
import { BlurredBackdrop, Flash, Rise } from "./pieces";

// Photos with no date anywhere (no camera data, no date in the name): a
// different line each, so a run of them doesn't repeat itself.
const UNDATED_LINES = [
  "Off the calendar, on the list",
  "No date. Still counts.",
  "Filed under: good times",
  "Timeless, apparently",
  "Somewhere in the year",
  "The calendar missed this one",
  "Date unknown, vibe certain",
  "Proof it happened",
];

/**
 * The hero montage: fast cuts, one photo per beat. Each photo is thrown in
 * as a tilted print over a blurred copy of itself, with its capture date
 * set as part of the design: a giant day number overlapping the bottom of
 * the print, the month, weekday and time stacked beside it.
 */
export const MomentCuts: React.FC<{
  p: Pop;
  media: MediaForComposition[];
  headline?: string | null;
  durationInFrames: number;
}> = ({ p, media, headline, durationInFrames }) => {
  const items = media.filter((m) => m.mediaType !== "audio");
  if (items.length === 0) return null;
  const seg = Math.max(18, Math.floor(durationInFrames / items.length));
  return (
    <AbsoluteFill style={{ background: p.bg }}>
      {items.map((m, i) => {
        const from = i * seg;
        const length = i === items.length - 1 ? Math.max(seg, durationInFrames - from) : seg;
        return (
          <Sequence key={`${m.id}-${i}`} from={from} durationInFrames={length}>
            <MomentCard p={p} media={m} index={i} total={items.length} headline={headline} length={length} />
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};

const MomentCard: React.FC<{
  p: Pop;
  media: MediaForComposition;
  index: number;
  total: number;
  headline?: string | null;
  length: number;
}> = ({ p, media, index, total, headline, length }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const px = usePx();
  const date = parseCapture(media.capturedAt);
  const fromLeft = index % 2 === 0;
  const tilt = fromLeft ? -3.5 : 3;

  const enter = spring({ frame, fps, config: { damping: 15, mass: 0.65, stiffness: 120 } });
  const numberIn = spring({ frame: frame - 2, fps, config: { damping: 20, mass: 0.8 } });
  const zoom = interpolate(frame, [0, length], [1.04, 1.14]);
  const drift = interpolate(frame, [0, length], [0, fromLeft ? -14 : 14]);
  const cardX = interpolate(enter, [0, 1], [fromLeft ? -px(760) : px(760), 0]);
  const cardRot = interpolate(enter, [0, 1], [fromLeft ? -18 : 18, tilt]);
  const numberY = interpolate(numberIn, [0, 1], [px(120), 0]);
  const accent = index % 2 === 0 ? p.accent : p.accent2;

  return (
    <AbsoluteFill>
      <BlurredBackdrop media={media} p={p} dim={0.42} />

      <div
        style={{
          position: "absolute",
          left: "50%",
          top: px(150),
          width: px(540),
          height: px(690),
          marginLeft: -px(270),
          transform: `translateX(${cardX}px) rotate(${cardRot}deg)`,
          background: p.paper,
          padding: px(12),
          borderRadius: px(22),
          boxShadow: `0 ${px(30)}px ${px(70)}px rgba(0,0,0,0.55)`,
        }}
      >
        <MediaFrame
          media={media}
          style={{ width: "100%", height: "100%", borderRadius: px(14), transform: `scale(${zoom})` }}
        />
      </div>

      {date ? (
        <div
          style={{
            position: "absolute",
            left: px(44),
            right: px(44),
            top: px(720),
            display: "flex",
            alignItems: "flex-end",
            gap: px(26),
            transform: `translateX(${drift}px)`,
          }}
        >
          <div
            style={{
              fontFamily: DISPLAY,
              fontSize: px(330),
              lineHeight: 0.86,
              color: accent,
              letterSpacing: "-0.01em",
              opacity: numberIn > 0.02 ? 1 : 0,
              transform: `translateY(${numberY}px)`,
              textShadow: `0 ${px(14)}px ${px(40)}px rgba(0,0,0,0.45)`,
            }}
          >
            {pad2(date.day)}
          </div>
          <div style={{ paddingBottom: px(18), minWidth: 0 }}>
            <Rise delay={5}>
              <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: px(30), letterSpacing: "0.2em", color: p.text, textTransform: "uppercase" }}>
                {date.monthName}
              </div>
            </Rise>
            <Rise delay={8}>
              <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: px(48), color: p.text, lineHeight: 1.05, marginTop: px(6) }}>
                {date.weekday}
              </div>
            </Rise>
            {date.time && (
              <Rise delay={11}>
                <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: px(26), letterSpacing: "0.1em", color: accent, marginTop: px(8), whiteSpace: "nowrap" }}>
                  {date.time} {"·"} {date.year}
                </div>
              </Rise>
            )}
          </div>
        </div>
      ) : (
        <div style={{ position: "absolute", left: 0, right: 0, top: px(1000), textAlign: "center" }}>
          <Rise delay={5}>
            <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: px(56), color: p.text }}>{UNDATED_LINES[index % UNDATED_LINES.length]}</div>
          </Rise>
        </div>
      )}

      <div
        style={{
          position: "absolute",
          top: px(56),
          left: px(40),
          right: px(40),
          display: "flex",
          justifyContent: "space-between",
          fontFamily: SANS,
          fontWeight: 700,
          fontSize: px(22),
          letterSpacing: "0.22em",
          textTransform: "uppercase",
          color: p.text,
          opacity: 0.85,
        }}
      >
        <span>
          {pad2(index + 1)} / {pad2(total)}
        </span>
        <span>{headline ?? "The moments"}</span>
      </div>

      <Flash frames={4} strength={index === 0 ? 0 : 0.7} />
    </AbsoluteFill>
  );
};
