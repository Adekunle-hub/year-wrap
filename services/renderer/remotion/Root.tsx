import React from "react";
import { Composition } from "remotion";
import { YearWrappedMovie } from "./compositions/YearWrappedMovie";
import { FPS } from "./types";
import type { YearWrappedMovieProps, Storyboard } from "./types";

const defaultStoryboard: Storyboard = {
  schemaVersion: "1.0",
  year: 2026,
  movieTitle: "2026: My Year",
  theme: "cinematic",
  tone: "mixed",
  fps: 30,
  width: 720,
  height: 1280,
  durationFrames: FPS * 20,
  scenes: [
    {
      id: "scene_intro",
      type: "intro",
      durationFrames: FPS * 10,
      headline: "Your Year, Wrapped",
      caption: null,
      voiceoverText: null,
      animation: "kinetic-type",
      mediaIds: [],
      statisticIds: [],
      sourceInputIds: [],
    },
    {
      id: "scene_next_chapter",
      type: "next-chapter",
      durationFrames: FPS * 10,
      headline: "2027",
      caption: "Onward.",
      voiceoverText: "Your story is far from over.",
      animation: "credits-sequence",
      mediaIds: [],
      statisticIds: [],
      sourceInputIds: [],
    },
  ],
  personalAward: { title: "Main Character of the Year", description: "No notes." },
  closingMessage: "Your story is far from over.",
};

const defaultProps: YearWrappedMovieProps = {
  storyboard: defaultStoryboard,
  media: [],
  statistics: {},
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="YearWrappedMovie"
      component={YearWrappedMovie}
      fps={FPS}
      width={defaultStoryboard.width}
      height={defaultStoryboard.height}
      durationInFrames={defaultStoryboard.durationFrames}
      defaultProps={defaultProps}
      calculateMetadata={async ({ props }) => {
        // `props` infers as `unknown` here (a known rough edge of
        // Composition's generics when no zod `schema` prop is passed) even
        // though it's really YearWrappedMovieProps at runtime.
        const storyboard = (props as YearWrappedMovieProps).storyboard;
        return {
          durationInFrames: Math.max(1, storyboard.durationFrames),
          width: storyboard.width,
          height: storyboard.height,
        };
      }}
    />
  );
};
