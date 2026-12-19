import type { MediaForComposition, Storyboard, YearWrappedMovieProps } from "@movie/types";
import { resolveApiUrl } from "@/lib/api-client";
import type { RenderMovieResponse } from "@/lib/types";

/**
 * The movie composition's props from what GET /renders/{id}/movie returns:
 * the same inputs the live player and the in-browser render draw from.
 */
export function movieInputProps(movie: RenderMovieResponse): YearWrappedMovieProps & { musicEnabled: boolean } {
  const ownAudioId = movie.storyboard.soundtrack?.audioAssetId;
  const media: MediaForComposition[] = movie.media
    .filter((m) => m.media_type !== "audio" || m.id === ownAudioId)
    .map((m) => ({
      id: m.id,
      mediaType: m.media_type,
      url: resolveApiUrl(m.download_url),
      thumbnailUrl: m.thumbnail_url ? resolveApiUrl(m.thumbnail_url) : null,
      capturedAt: m.captured_at_local,
    }));
  // No theme music files ship with the movie (see YearWrappedMovie), so the
  // background track stays off; a person's own uploaded audio still plays.
  return { storyboard: movie.storyboard as unknown as Storyboard, media, statistics: movie.statistics, musicEnabled: false };
}
