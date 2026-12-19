import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { MediaForComposition } from "../types";
import { MediaFrame } from "../components/MediaFrame";
import { DISPLAY, SERIF, rgba, usePx, type Pop } from "./style";
import { preferThumb } from "./MonthChapter";

// The wall shows every photo; past this many tiles they get too small to read as photos.
const MAX_TILES = 126;

/**
 * A tilted, slowly scrolling wall of every photo, tiles popping in one
 * after another, with a giant headline cut through it. More photos means
 * more, smaller tiles (3 to 7 columns), all landing within ~1.5s, so 200
 * photos read as one big picture of the year rather than a strobe.
 */
export const PhotoMosaic: React.FC<{
  p: Pop;
  media: MediaForComposition[];
  headline?: string | null;
  caption?: string | null;
  durationInFrames: number;
}> = ({ p, media, headline, caption, durationInFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const px = usePx();
  const items = media.filter((m) => m.mediaType !== "audio").slice(0, MAX_TILES).map(preferThumb);
  if (items.length === 0) return null;

  const cols = items.length <= 15 ? 3 : items.length <= 40 ? 5 : 7;
  const minTiles = cols * 5;
  const tiles = Array.from({ length: Math.max(minTiles, Math.ceil(items.length / cols) * cols) }, (_, i) => items[i % items.length]);
  const tile = px(cols === 3 ? 250 : cols === 5 ? 150 : 108);
  const gap = px(cols === 3 ? 14 : cols === 5 ? 10 : 8);
  const rows = tiles.length / cols;
  const gridH = rows * (tile * 1.25 + gap);
  // Pan the whole wall past the camera: further for taller walls.
  const pan = Math.max(px(220), gridH * 0.22);
  const scroll = interpolate(frame, [0, durationInFrames], [Math.min(px(60), pan * 0.3), -pan]);
  const stagger = Math.min(1.6, 45 / tiles.length);
  const zoom = interpolate(frame, [0, durationInFrames], [1.05, 1.18]);
  const titleIn = spring({ frame: frame - 10, fps, config: { damping: 12, mass: 0.8 } });
  const words = (headline ?? "The moments").split(" ");

  return (
    <AbsoluteFill style={{ background: p.bg, overflow: "hidden" }}>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${cols}, ${tile}px)`,
            gap,
            transform: `rotate(-8deg) scale(${zoom}) translateY(${scroll}px)`,
          }}
        >
          {tiles.map((m, i) => {
            const s = spring({ frame: frame - i * stagger, fps, config: { damping: 13, mass: 0.6 } });
            return (
              <div
                key={i}
                style={{
                  width: tile,
                  height: tile * 1.25,
                  transform: `scale(${s}) rotate(${interpolate(s, [0, 1], [i % 2 ? 20 : -20, 0])}deg)`,
                  borderRadius: cols === 3 ? px(16) : px(10),
                  overflow: "hidden",
                  // Tight shadow: dozens of big soft shadows made this the slowest scene.
                  boxShadow: `0 ${px(6)}px ${px(10)}px rgba(0,0,0,0.5)`,
                }}
              >
                <MediaFrame media={m} style={{ width: "100%", height: "100%" }} />
              </div>
            );
          })}
        </div>
      </AbsoluteFill>

      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 50%, ${rgba(p.bg, 0x55 / 255)} 0%, ${rgba(p.bg, 0xdd / 255)} 75%)` }} />

      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", textAlign: "center", padding: px(40) }}>
        {words.map((w, i) => {
          const s = spring({ frame: frame - 10 - i * 4, fps, config: { damping: 11, mass: 0.7 } });
          return (
            <div
              key={i}
              style={{
                fontFamily: DISPLAY,
                fontSize: px(150),
                lineHeight: 0.95,
                textTransform: "uppercase",
                color: i % 2 ? p.accent : p.text,
                transform: `scale(${interpolate(s, [0, 1], [1.8, 1])})`,
                opacity: s > 0.02 ? 1 : 0,
                textShadow: `0 ${px(8)}px ${px(30)}px rgba(0,0,0,0.6)`,
              }}
            >
              {w}
            </div>
          );
        })}
        {caption && (
          <div
            style={{
              fontFamily: SERIF,
              fontStyle: "italic",
              fontSize: px(46),
              color: p.text,
              marginTop: px(20),
              opacity: interpolate(titleIn, [0, 1], [0, 1]),
            }}
          >
            {caption}
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
