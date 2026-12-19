import React from "react";
import { Img } from "remotion";
import { Video } from "@remotion/media";
import type { MediaForComposition } from "../types";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

/** "2026-12-09T13:41:21" -> "DEC 9 '26". Parsed by hand: the value is a naive local time, so a Date would shift it into the renderer's timezone. */
export function formatCaptureDate(capturedAt: string | null | undefined): string | null {
  const match = capturedAt?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const [, year, month, day] = match;
  const monthName = MONTHS[Number(month) - 1];
  if (!monthName) return null;
  return `${monthName} ${Number(day)} '${year.slice(2)}`;
}

/**
 * Renders a photo or video asset, optionally with an orange film-camera date
 * stamp in the corner (off by default: the wrapped/ scenes design dates into
 * the layout instead), falling back to a neutral empty tile when absent (never a stock
 * placeholder). The stamp sits on the frame, not the image, so it stays put
 * while callers zoom or pan the image via `style.transform`.
 */
export const MediaFrame: React.FC<{
  media: MediaForComposition | undefined;
  style?: React.CSSProperties;
  showDate?: boolean;
}> = ({ media, style, showDate = false }) => {
  if (!media || !media.url) {
    return (
      <div
        style={{
          background: "#1a1a1d",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          ...style,
        }}
      />
    );
  }

  const { transform, ...frameStyle } = style ?? {};
  const mediaStyle: React.CSSProperties = { width: "100%", height: "100%", objectFit: "cover", transform };
  const dateLabel = showDate ? formatCaptureDate(media.capturedAt) : null;

  return (
    <div style={{ position: "relative", overflow: "hidden", boxSizing: "border-box", containerType: "size", ...frameStyle }}>
      {media.mediaType === "video" ? <Video src={media.url} style={mediaStyle} muted /> : <Img src={media.url} style={mediaStyle} />}
      {dateLabel && (
        <div
          style={{
            position: "absolute",
            right: "5cqw",
            bottom: "4cqh",
            fontFamily: "'Courier New', ui-monospace, monospace",
            fontWeight: 700,
            fontSize: "clamp(11px, 6.5cqh, 46px)",
            letterSpacing: "0.08em",
            color: "#ff9a3c",
            textShadow: "0 0 6px rgba(255,120,30,0.85), 0 0 2px rgba(0,0,0,0.6)",
            whiteSpace: "nowrap",
          }}
        >
          {dateLabel}
        </div>
      )}
    </div>
  );
};
