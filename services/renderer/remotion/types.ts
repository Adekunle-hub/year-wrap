/**
 * Self-contained TS mirror of packages/contracts/storyboard.schema.json —
 * the canonical PRD v2 storyboard contract. This is a hand-maintained
 * mirror (see packages/contracts/README.md "Known gaps": the JSON Schema,
 * this file, and services/backend/app/schemas/storyboard.py are three
 * independent copies of one shape with no codegen between them yet).
 */

export const SCENE_TYPES = [
  "intro",
  "statistic",
  "monthly-montage",
  "highlight",
  "plot-twist",
  "people",
  "reflection",
  "next-chapter",
] as const;
export type SceneType = (typeof SCENE_TYPES)[number];

export const ANIMATION_IDS = [
  "cinematic-reveal",
  "animated-counter",
  "film-strip",
  "polaroid-fall",
  "kinetic-type",
  "newspaper-reveal",
  "parallax-zoom",
  "split-screen",
  "film-burn",
  "scrapbook",
  "calendar-flip",
  "timeline",
  "beat-sync",
  "confetti",
  "crossfade",
  "credits-sequence",
  "photo-wall",
  "countdown",
  "title-slam",
  "moment-cuts",
  "year-numbers",
  "photo-mosaic",
  "award-reveal",
  "quote-slam",
  "finale",
  "soundtrack-card",
  "month-chapter",
] as const;
export type AnimationId = (typeof ANIMATION_IDS)[number];

export const THEMES = ["cinematic", "beautiful_chaos", "nostalgic", "minimal"] as const;
export type ThemeId = (typeof THEMES)[number];

export interface Scene {
  id: string;
  type: SceneType;
  durationFrames: number;
  headline?: string | null;
  caption?: string | null;
  voiceoverText?: string | null;
  animation: AnimationId;
  mediaIds: string[];
  statisticIds: string[];
  sourceInputIds: string[];
}

export interface PersonalAward {
  title: string;
  description: string;
}

/** Song of the year from Spotify: shown in the movie, never mixed into its audio. */
export interface Soundtrack {
  /** "spotify": shown only (pages play it beside the video). "upload": the person's own audio file, mixed into the movie. */
  provider: "spotify" | "upload";
  trackId: string;
  /** For "upload": the audio asset (sent in the render job's media list). */
  audioAssetId?: string | null;
  title: string;
  artist: string;
  album?: string | null;
  /** Spotify CDN URL in the storyboard; the render worker swaps it for a data: URL before rendering. */
  imageUrl?: string | null;
  externalUrl?: string | null;
  /** The chosen part. Spotify: pages play it beside the silent video. Upload: the movie plays from startMs. */
  durationMs?: number | null;
  startMs?: number | null;
  clipMs?: number | null;
}

export interface Storyboard {
  schemaVersion: "1.0";
  year: number;
  movieTitle: string;
  theme: ThemeId;
  tone: string;
  fps: 30;
  width: 720 | 1080;
  height: 1280 | 1920;
  durationFrames: number;
  scenes: Scene[];
  personalAward?: PersonalAward | null;
  closingMessage: string;
  soundtrack?: Soundtrack | null;
}

export interface MediaForComposition {
  id: string;
  mediaType: "image" | "video" | "audio";
  url: string;
  thumbnailUrl?: string | null;
  /** Naive local capture time from EXIF, e.g. "2026-12-09T13:41:21". */
  capturedAt?: string | null;
}

export type YearWrappedMovieProps = {
  storyboard: Storyboard;
  media: MediaForComposition[];
  statistics: Record<string, unknown>;
};

export const RESOLUTIONS: Record<string, { width: number; height: number }> = {
  "720x1280": { width: 720, height: 1280 },
  "1080x1920": { width: 1080, height: 1920 },
};

export const FPS = 30;
