import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MediaForComposition } from "../types";
import { DISPLAY, SANS, SERIF, parseCapture, usePx, type CaptureDate, type Pop } from "./style";
import { Rise, useCountUp } from "./pieces";

function countFromStat(value: unknown): number | null {
  if (typeof value === "number") return value;
  if (value && typeof value === "object" && typeof (value as { count?: unknown }).count === "number") {
    return (value as { count: number }).count;
  }
  return null;
}

/**
 * Bold flat-colour stat card. Every number is computed from the media the
 * person actually uploaded (falling back to backend statistics), never
 * invented: photo/video counts, distinct days captured, first and latest
 * capture date.
 */
export const YearNumbers: React.FC<{
  p: Pop;
  media: MediaForComposition[];
  statistics: Record<string, unknown>;
  headline?: string | null;
}> = ({ p, media, statistics, headline }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const px = usePx();

  const photos = media.filter((m) => m.mediaType === "image").length || countFromStat(statistics.total_photos) || 0;
  const videos = media.filter((m) => m.mediaType === "video").length || countFromStat(statistics.total_videos) || 0;
  const dates = media
    .map((m) => parseCapture(m.capturedAt))
    .filter((d): d is CaptureDate => d !== null)
    .sort((a, b) => a.dayKey.localeCompare(b.dayKey));
  const days = new Set(dates.map((d) => d.dayKey)).size;
  const first = dates[0];
  const last = dates[dates.length - 1];

  const big = useCountUp(photos, 8, 26);
  const daysCount = useCountUp(days, 22, 18);
  const bgIn = spring({ frame, fps, config: { damping: 22 } });
  const spin = frame * 0.6;

  return (
    <AbsoluteFill style={{ background: p.accent, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          width: px(900),
          height: px(900),
          right: -px(420),
          top: -px(260),
          borderRadius: "50%",
          border: `${px(70)}px solid ${p.accent2}`,
          opacity: 0.9,
          transform: `scale(${interpolate(bgIn, [0, 1], [0.4, 1])}) rotate(${spin}deg)`,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: px(520),
          height: px(520),
          left: -px(260),
          bottom: -px(160),
          background: p.ink,
          borderRadius: px(60),
          transform: `rotate(${30 - spin * 0.5}deg) scale(${interpolate(bgIn, [0, 1], [0.3, 1])})`,
        }}
      />

      <AbsoluteFill style={{ padding: `${px(170)}px ${px(56)}px`, color: p.ink }}>
        <Rise delay={2}>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: px(26), letterSpacing: "0.3em", textTransform: "uppercase" }}>
            {headline ?? "Your year in numbers"}
          </div>
        </Rise>

        <Rise delay={6} distance={100}>
          <div style={{ display: "flex", alignItems: "baseline", gap: px(18), marginTop: px(20) }}>
            <span style={{ fontFamily: DISPLAY, fontSize: px(300), lineHeight: 0.95 }}>{big}</span>
            <span style={{ fontFamily: DISPLAY, fontSize: px(84), lineHeight: 1, textTransform: "uppercase" }}>
              {photos === 1 ? "photo" : "photos"}
            </span>
          </div>
        </Rise>

        {videos > 0 && (
          <Rise delay={14}>
            <div style={{ fontFamily: DISPLAY, fontSize: px(70), textTransform: "uppercase" }}>
              + {videos} {videos === 1 ? "video" : "videos"}
            </div>
          </Rise>
        )}

        {days > 0 && (
          <Rise delay={20}>
            <div
              style={{
                display: "inline-block",
                marginTop: px(26),
                background: p.ink,
                color: p.accent,
                fontFamily: DISPLAY,
                fontSize: px(74),
                padding: `${px(6)}px ${px(22)}px`,
                textTransform: "uppercase",
                transform: "rotate(-2deg)",
              }}
            >
              {daysCount} {days === 1 ? "day" : "days"} captured
            </div>
          </Rise>
        )}

        {first && last && (
          <div style={{ marginTop: px(70), display: "flex", flexDirection: "column", gap: px(14) }}>
            <Rise delay={30}>
              <DateRow label="First snap" date={first} p={p} />
            </Rise>
            {last.dayKey !== first.dayKey && (
              <Rise delay={36}>
                <DateRow label="Latest" date={last} p={p} />
              </Rise>
            )}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const DateRow: React.FC<{ label: string; date: CaptureDate; p: Pop }> = ({ label, date, p }) => {
  const px = usePx();
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: px(20), borderTop: `${px(3)}px solid ${p.ink}`, paddingTop: px(12) }}>
      <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: px(24), letterSpacing: "0.24em", textTransform: "uppercase", width: px(190) }}>
        {label}
      </span>
      <span style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: px(58), lineHeight: 1 }}>
        {date.monthShort} {date.day}, {date.year}
      </span>
    </div>
  );
};
