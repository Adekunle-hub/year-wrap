"use client";

import { useEffect, useMemo, useState } from "react";
import { Player } from "@remotion/player";
import { YearWrappedMovie } from "@movie/compositions/YearWrappedMovie";
import { api } from "@/lib/api-client";
import { movieInputProps } from "@/lib/movieInputProps";
import type { RenderMovieResponse } from "@/lib/types";

/**
 * The movie, playing in the browser while the MP4 renders: the same
 * composition the render worker draws (services/renderer/remotion), fed the
 * same storyboard, photos and numbers. Nothing to wait for to watch it; the
 * file is only needed to save and share.
 */
export default function LiveMoviePlayer({ jobId }: { jobId: string }) {
  const [movie, setMovie] = useState<RenderMovieResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .getRenderMovie(jobId, controller.signal)
      .then(setMovie)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [jobId]);

  const inputProps = useMemo(() => (movie ? movieInputProps(movie) : null), [movie]);

  if (failed) {
    return (
      <div className="flex aspect-[9/16] w-full items-center justify-center rounded-[20px] bg-white/5 p-6 text-center text-xs leading-5 text-white/70">
        The quick preview couldn&apos;t load here. Your video file is on its way.
      </div>
    );
  }
  if (!inputProps) {
    return <div className="aspect-[9/16] w-full animate-pulse rounded-[20px] bg-white/10" />;
  }
  const sb = inputProps.storyboard;
  return (
    <Player
      component={YearWrappedMovie}
      inputProps={inputProps}
      durationInFrames={Math.max(1, sb.durationFrames)}
      fps={sb.fps}
      compositionWidth={sb.width}
      compositionHeight={sb.height}
      controls
      clickToPlay
      doubleClickToFullscreen
      allowFullscreen
      spaceKeyToPlayOrPause
      acknowledgeRemotionLicense
      style={{ width: "100%", aspectRatio: `${sb.width} / ${sb.height}`, borderRadius: 20, overflow: "hidden", background: "#000" }}
    />
  );
}
