import React from "react";
import { AbsoluteFill } from "remotion";
import type { Scene, MediaForComposition, Soundtrack, ThemeId } from "./types";
import { getSceneTheme } from "./theme";
import { Grain } from "./components/Grain";
import { PolaroidFall } from "./components/PolaroidFall";
import { FilmStrip } from "./components/FilmStrip";
import { KineticType } from "./components/KineticType";
import { ParallaxZoom } from "./components/ParallaxZoom";
import { SplitScreenMontage } from "./components/SplitScreenMontage";
import { FilmBurn } from "./components/FilmBurn";
import { NewspaperReveal } from "./components/NewspaperReveal";
import { CreditsSequence } from "./components/CreditsSequence";
import { Confetti } from "./components/Confetti";
import { BeatSyncTransition } from "./components/BeatSyncTransition";
import { Scrapbook } from "./components/Scrapbook";
import { Crossfade } from "./components/Crossfade";
import { CinematicReveal } from "./components/CinematicReveal";
import { AnimatedCounter } from "./components/AnimatedCounter";
import { CalendarFlip } from "./components/CalendarFlip";
import { Timeline } from "./components/Timeline";
import { PhotoWall } from "./components/PhotoWall";
import { Countdown } from "./components/Countdown";
import { getPop } from "./wrapped/style";
import { TitleSlam } from "./wrapped/TitleSlam";
import { MomentCuts } from "./wrapped/MomentCuts";
import { YearNumbers } from "./wrapped/YearNumbers";
import { PhotoMosaic } from "./wrapped/PhotoMosaic";
import { MonthChapter } from "./wrapped/MonthChapter";
import { AwardReveal } from "./wrapped/AwardReveal";
import { QuoteSlam } from "./wrapped/QuoteSlam";
import { Finale } from "./wrapped/Finale";
import { SoundtrackCard } from "./wrapped/SoundtrackCard";

/**
 * Maps a scene's `animation` id (one of the fixed, predefined set — see
 * packages/contracts/storyboard.schema.json's `animation` enum, mirrored in
 * ./types.ts ANIMATION_IDS) to the Remotion component that renders it. This
 * indirection is the enforcement point for "the AI never emits executable
 * rendering code": a storyboard can only select an id from this table,
 * never arbitrary markup or logic.
 */
export const SceneRenderer: React.FC<{
  scene: Scene;
  media: MediaForComposition[];
  statistics: Record<string, unknown>;
  theme: ThemeId;
  year: number;
  durationInFrames: number;
  soundtrack?: Soundtrack | null;
}> = ({ scene, media, statistics, theme, year, durationInFrames, soundtrack }) => {
  const sceneTheme = getSceneTheme(theme);
  const pop = getPop(theme);
  const sceneMedia = scene.mediaIds
    .map((id) => media.find((m) => m.id === id))
    .filter((m): m is MediaForComposition => Boolean(m));
  const sceneStats = scene.statisticIds
    .map((key) => ({ key, value: statistics[key] }))
    .filter((s) => s.value !== undefined);

  let content: React.ReactNode;
  switch (scene.animation) {
    case "title-slam":
      content = <TitleSlam p={pop} year={year} headline={scene.headline} caption={scene.caption} media={sceneMedia} />;
      break;
    case "moment-cuts":
      content = <MomentCuts p={pop} media={sceneMedia} headline={scene.headline} durationInFrames={durationInFrames} />;
      break;
    case "year-numbers":
      content = <YearNumbers p={pop} media={media} statistics={statistics} headline={scene.headline} />;
      break;
    case "photo-mosaic":
      content = (
        // "All of it counted": the wall shows every photo in the movie, not just the scene's anchors.
        <PhotoMosaic p={pop} media={media} headline={scene.headline} caption={scene.caption} durationInFrames={durationInFrames} />
      );
      break;
    case "month-chapter":
      content = (
        <MonthChapter
          p={pop}
          media={sceneMedia}
          headline={scene.headline}
          caption={scene.caption}
          durationInFrames={durationInFrames}
          index={Number(scene.id.match(/(\d+)$/)?.[1] ?? 0)}
        />
      );
      break;
    case "award-reveal":
      content = <AwardReveal p={pop} year={year} media={sceneMedia} headline={scene.headline} caption={scene.caption} />;
      break;
    case "quote-slam":
      content = <QuoteSlam p={pop} label={scene.headline} text={scene.caption} durationInFrames={durationInFrames} media={sceneMedia} />;
      break;
    case "soundtrack-card":
      content = <SoundtrackCard p={pop} soundtrack={soundtrack} headline={scene.headline} />;
      break;
    case "finale":
      content = (
        <Finale p={pop} year={year} media={sceneMedia} headline={scene.headline} caption={scene.caption} durationInFrames={durationInFrames} />
      );
      break;
    case "cinematic-reveal":
      content = <CinematicReveal media={sceneMedia[0]} headline={scene.headline} theme={sceneTheme} />;
      break;
    case "animated-counter":
      content = <AnimatedCounter statistics={sceneStats} headline={scene.headline} theme={sceneTheme} />;
      break;
    case "film-strip":
      content = <FilmStrip media={sceneMedia} durationInFrames={durationInFrames} />;
      break;
    case "polaroid-fall":
      content = <PolaroidFall media={sceneMedia} seed={scene.id} />;
      break;
    case "kinetic-type":
      content = <KineticType title={scene.headline ?? undefined} caption={scene.caption ?? undefined} theme={sceneTheme} />;
      break;
    case "newspaper-reveal":
      content = <NewspaperReveal title={scene.headline ?? undefined} caption={scene.caption ?? undefined} theme={sceneTheme} />;
      break;
    case "parallax-zoom":
      content = <ParallaxZoom media={sceneMedia[0]} durationInFrames={durationInFrames} />;
      break;
    case "split-screen":
      content = <SplitScreenMontage media={sceneMedia} />;
      break;
    case "film-burn":
      content = <FilmBurn media={sceneMedia[0]} durationInFrames={durationInFrames} />;
      break;
    case "scrapbook":
      content = <Scrapbook media={sceneMedia} caption={scene.caption ?? undefined} theme={sceneTheme} seed={scene.id} />;
      break;
    case "calendar-flip":
      content = <CalendarFlip headline={scene.headline} caption={scene.caption} theme={sceneTheme} />;
      break;
    case "timeline":
      content = <Timeline media={sceneMedia} theme={sceneTheme} durationInFrames={durationInFrames} />;
      break;
    case "beat-sync":
      content = <BeatSyncTransition media={sceneMedia} />;
      break;
    case "confetti":
      content = (
        <>
          <NewspaperReveal title={scene.headline ?? undefined} caption={scene.caption ?? undefined} theme={sceneTheme} />
          <Confetti />
        </>
      );
      break;
    case "crossfade":
      content = (
        <Crossfade
          media={sceneMedia[0]}
          caption={scene.caption ?? undefined}
          voiceoverText={scene.voiceoverText ?? undefined}
          theme={sceneTheme}
          durationInFrames={durationInFrames}
        />
      );
      break;
    case "credits-sequence":
      content = (
        <CreditsSequence
          title={scene.headline ?? undefined}
          caption={scene.caption ?? undefined}
          voiceoverText={scene.voiceoverText ?? undefined}
          theme={sceneTheme}
          durationInFrames={durationInFrames}
        />
      );
      break;
    case "photo-wall":
      content = <PhotoWall media={sceneMedia} theme={sceneTheme} seed={scene.id} />;
      break;
    case "countdown":
      content = <Countdown headline={scene.headline} caption={scene.caption} theme={sceneTheme} durationInFrames={durationInFrames} />;
      break;
    default:
      content = null;
  }

  return (
    <AbsoluteFill style={{ background: sceneTheme.ink }}>
      {content}
      <Grain opacity={WRAPPED_ANIMATIONS.has(scene.animation) ? pop.grain : sceneTheme.grain} />
    </AbsoluteFill>
  );
};

const WRAPPED_ANIMATIONS = new Set<string>([
  "soundtrack-card",
  "title-slam",
  "moment-cuts",
  "year-numbers",
  "photo-mosaic",
  "month-chapter",
  "award-reveal",
  "quote-slam",
  "finale",
]);
