/**
 * Hand-mirrored client-side types for services/backend's /api/v1 JSON
 * responses (app/schemas/*.py). No shared codegen between the two yet —
 * see packages/contracts/README.md "Known gaps".
 */
import type { ThemeId } from "./theme";

export type ExperienceMode = "camera_roll" | "tell_my_story" | "full";

export type SessionStatus =
  | "draft"
  | "scanning"
  | "reviewing"
  | "discovering"
  | "generating"
  | "ready"
  | "rendering"
  | "rendered"
  | "published"
  | "deleted";

export interface SessionResponse {
  id: string;
  first_name: string | null;
  target_year: number;
  experience_mode: ExperienceMode;
  selected_theme: ThemeId | null;
  status: SessionStatus;
  created_at: string;
  updated_at: string;
  expires_at: string;
}

export type MediaType = "image" | "video" | "audio";
export type ProcessingStatus = "pending" | "uploaded" | "normalizing" | "analyzed" | "failed";
export type ApprovalStatus = "pending_review" | "approved" | "removed";

export interface MediaAssetResponse {
  id: string;
  media_type: MediaType;
  storage_path: string;
  thumbnail_path: string | null;
  captured_at_local: string | null;
  date_source: string;
  date_confidence: string;
  quality_score: number | null;
  /** Starred on the review screen: always featured in the movie. */
  is_favorite: boolean;
  duplicate_group_id: string | null;
  processing_status: ProcessingStatus;
  approval_status: ApprovalStatus;
  category: string | null;
}

export type RenderJobStatus =
  | "queued"
  | "processing"
  | "rendering"
  | "finalizing"
  | "completed"
  | "failed"
  | "cancelled"
  | "expired";

export interface RenderStatusResponse {
  id: string;
  session_id: string;
  storyboard_id: string;
  status: RenderJobStatus;
  progress: number;
  attempts: number;
  error_code: string | null;
  error_message: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
  download_url: string | null;
  /** The movie file is made in this browser (the page renders and uploads it), not by a render server. */
  made_in_browser?: boolean;
}

export interface StatisticOut {
  statistic_key: string;
  statistic_value: number | string | null;
  source_scope: string;
  denominator: number | null;
  applicable: boolean;
}

export interface StatisticsResponse {
  session_id: string;
  statistics: StatisticOut[];
}

export interface StoryboardResponse {
  id: string;
  storyboard: {
    movieTitle: string;
    theme: string;
    tone: string;
    scenes: Array<{
      id: string;
      type: string;
      headline?: string;
      caption?: string;
      durationFrames: number;
    }>;
    personalAward?: { title: string; description: string } | null;
    closingMessage?: string | null;
    soundtrack?: Soundtrack | null;
  };
  is_fallback: boolean;
}

/** GET /renders/{id}/movie: the render's inputs, for the live in-browser player. */
export interface RenderMovieResponse {
  storyboard: StoryboardResponse["storyboard"];
  media: {
    id: string;
    media_type: "image" | "video" | "audio";
    download_url: string;
    thumbnail_url: string | null;
    captured_at_local: string | null;
  }[];
  statistics: Record<string, unknown>;
}

export interface PublicMovieResponse {
  first_name: string | null;
  theme: string | null;
  created_at: string;
  download_url: string | null;
  soundtrack?: Soundtrack | null;
}

/**
 * Song of the year.
 * "spotify": picked from Spotify (services/backend app/music/spotify.py).
 * Metadata only: Spotify's terms forbid putting its audio in a video, so the
 * movie shows it and pages play it with Spotify's embed beside the video.
 * "upload": the person's own audio file. The chosen part is mixed into the
 * movie file, so it plays in the download and wherever it's shared.
 */
export interface Soundtrack {
  provider: "spotify" | "upload";
  trackId: string;
  /** "upload" only: the uploaded audio asset and where to play it from. */
  audioAssetId?: string | null;
  audioUrl?: string | null;
  title: string;
  artist: string;
  album?: string | null;
  imageUrl?: string | null;
  thumbUrl?: string | null;
  externalUrl?: string | null;
  durationMs?: number | null;
  explicit?: boolean;
  /** The part of the song (max 30s) that plays with the movie. */
  startMs?: number | null;
  clipMs?: number | null;
}

/** The 8 Camera Roll Challenge upload prompts (Chapter 3) — ids double as MediaAsset.category values. */
export const CAMERA_ROLL_PROMPTS = [
  { id: "favourite_photo", label: "Your favourite photo of the year" },
  { id: "relive_moment", label: "A video or photo of a moment you'd relive" },
  { id: "main_character", label: "A proud, confident, 'main character' photo of you" },
  { id: "secret_story", label: "A photo with a secret story", allowVoiceNote: true },
  { id: "funniest", label: "The funniest photo, meme, screenshot, or video" },
  { id: "the_people", label: "Photos of the people who made your year" },
  { id: "meaningful_screenshot", label: "A meaningful or funny screenshot" },
  { id: "almost_forgotten", label: "An almost-forgotten photo" },
] as const;

export type CameraRollPromptId = (typeof CAMERA_ROLL_PROMPTS)[number]["id"];

/** A note on the public /wall page (services/backend app/api/v1/wall.py). */
export interface WallNote {
  id: string;
  first_name: string;
  message: string;
  created_at: string;
  /** Written from this browser, so it can be deleted here. */
  mine: boolean;
}

export interface WallPage {
  notes: WallNote[];
  next_before: string | null;
}
