import React from "react";
import { AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
// @remotion/media works in all three places the movie is drawn: the website's
// player, the server worker, and rendering in the visitor's own browser.
import { Audio } from "@remotion/media";
import type { YearWrappedMovieProps } from "../types";
import { SceneRenderer } from "../SceneRenderer";
import { getPop, usePx, type Pop } from "../wrapped/style";

/** Frames the colour wipe between two scenes takes; the cut happens at its midpoint. */
const WIPE_FRAMES = 12;

/**
 * The single Remotion composition reused by both the in-app Player preview
 * and the final export render (services/renderer/render-worker.ts) — see
 * PRD "Live in-app preview mirrors the same composition used for final
 * export".
 *
 * Background music: looks for `public/audio/<theme>.mp3`. No licensed
 * tracks are bundled with this build (see docs/deployment.md "Licensing").
 * Remotion's renderer does NOT silently skip a missing `<Audio src>` — it
 * fails the whole render — so render-worker.ts checks the file exists on
 * disk first and passes `musicEnabled={false}` when it doesn't. Drop real
 * theme-named mp3 files into public/audio to enable it.
 */
export const YearWrappedMovie: React.FC<
  YearWrappedMovieProps & { musicEnabled?: boolean; narrationEnabled?: boolean }
> = ({ storyboard, media, statistics, musicEnabled = false, narrationEnabled = true }) => {
  const pop = getPop(storyboard.theme);
  const { fps, durationInFrames } = useVideoConfig();
  // The person's own audio (uploaded, not Spotify) is mixed into the movie
  // itself, from the part they chose, so it plays in the download and
  // wherever the file is shared.
  const st = storyboard.soundtrack;
  const ownAudio =
    st?.provider === "upload" && st.audioAssetId
      ? media.find((m) => m.id === st.audioAssetId && m.mediaType === "audio")
      : undefined;
  const fadeIn = Math.round(fps * 0.6);
  const fadeOut = Math.round(fps * 1.5);
  let cursor = 0;
  const sequences = storyboard.scenes.map((scene) => {
    const from = cursor;
    cursor += scene.durationFrames;
    return { scene, from };
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {ownAudio ? (
        <Audio
          src={ownAudio.url}
          trimBefore={Math.round(((st?.startMs ?? 0) / 1000) * fps)}
          volume={(f) =>
            interpolate(f, [0, fadeIn, durationInFrames - fadeOut, durationInFrames], [0, 1, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          }
        />
      ) : musicEnabled ? (
        <Audio
          src={staticFile(`audio/${storyboard.theme}.mp3`)}
          volume={(f) => {
            const hasNarrationNow = narrationEnabled && isDuringNarration(f, sequences);
            return hasNarrationNow ? 0.25 : 0.7;
          }}
        />
      ) : null}

      {sequences.map(({ scene, from }) => (
        <Sequence key={scene.id} from={from} durationInFrames={scene.durationFrames} name={scene.type}>
          <SceneRenderer
            scene={scene}
            media={media}
            statistics={statistics}
            theme={storyboard.theme}
            year={storyboard.year}
            durationInFrames={scene.durationFrames}
            soundtrack={storyboard.soundtrack ?? null}
          />
        </Sequence>
      ))}

      {sequences.slice(1).map(({ scene, from }, i) => (
        <Sequence key={`wipe-${scene.id}`} from={from - WIPE_FRAMES / 2} durationInFrames={WIPE_FRAMES} name="wipe">
          <ColourWipe color={i % 2 === 0 ? pop.accent : pop.accent2} reverse={i % 2 === 1} />
        </Sequence>
      ))}

      <StoryProgress p={pop} sequences={sequences} />
    </AbsoluteFill>
  );
};

/** A skewed band of colour that sweeps across the frame, covering the cut between two scenes. */
const ColourWipe: React.FC<{ color: string; reverse: boolean }> = ({ color, reverse }) => {
  const frame = useCurrentFrame();
  const x = interpolate(frame, [0, WIPE_FRAMES], reverse ? [140, -140] : [-140, 140]);
  return (
    <AbsoluteFill style={{ pointerEvents: "none", overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          top: "-20%",
          bottom: "-20%",
          // Wide enough that, even skewed, it covers the whole frame at the cut.
          left: "-50%",
          width: "200%",
          background: color,
          transform: `translateX(${x}%) skewX(-14deg)`,
        }}
      />
    </AbsoluteFill>
  );
};

/** Story-style segmented progress bar across the top, one segment per scene. */
const StoryProgress: React.FC<{
  p: Pop;
  sequences: { scene: { id: string; durationFrames: number }; from: number }[];
}> = ({ sequences }) => {
  const frame = useCurrentFrame();
  const px = usePx();
  return (
    <div style={{ position: "absolute", top: px(22), left: px(20), right: px(20), display: "flex", gap: px(6) }}>
      {sequences.map(({ scene, from }) => {
        const fill = interpolate(frame, [from, from + scene.durationFrames], [0, 100], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
        return (
          <div
            key={scene.id}
            style={{
              flex: scene.durationFrames,
              height: px(5),
              borderRadius: px(3),
              background: "rgba(255,255,255,0.28)",
              overflow: "hidden",
              boxShadow: "0 1px 4px rgba(0,0,0,0.25)",
            }}
          >
            <div style={{ width: `${fill}%`, height: "100%", background: "#fff" }} />
          </div>
        );
      })}
    </div>
  );
};

function isDuringNarration(
  frame: number,
  sequences: { scene: { voiceoverText?: string | null; durationFrames: number }; from: number }[]
): boolean {
  return sequences.some(
    (seq) => Boolean(seq.scene.voiceoverText) && frame >= seq.from && frame < seq.from + seq.scene.durationFrames
  );
}
