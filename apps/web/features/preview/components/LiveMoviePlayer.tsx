"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { YearWrappedMovie } from "@movie/compositions/YearWrappedMovie";
import { SpotifySoundtrackBox, useSpotifySoundtrack } from "@/components/shared/SpotifySoundtrack";
import { api } from "@/lib/api-client";
import { movieInputProps } from "@/lib/movieInputProps";
import type { RenderMovieResponse } from "@/lib/types";

const frameClass = "rounded-[28px] border border-border bg-[#17231e] p-2 shadow-[0_20px_60px_rgba(29,41,35,0.18)] sm:p-3";

/**
 * The movie, playing in the browser while the MP4 renders: the same
 * composition the render worker draws (services/renderer/remotion), fed the
 * same storyboard, photos and numbers. Nothing to wait for to watch it; the
 * file is only needed to save and share. A chosen Spotify song plays beside
 * it, as it does beside the finished file.
 */
export default function LiveMoviePlayer({ jobId }: { jobId: string }) {
  const [movie, setMovie] = useState<RenderMovieResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const playerRef = useRef<PlayerRef>(null);
  const spotify = useSpotifySoundtrack(movie?.storyboard.soundtrack);
  const { onPlay, onPause, onEnded } = spotify;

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

  // Start and stop the song with the player (it mounts once inputProps exist).
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onPause);
    player.addEventListener("ended", onEnded);
    return () => {
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onPause);
      player.removeEventListener("ended", onEnded);
    };
  }, [inputProps, onPlay, onPause, onEnded]);

  if (failed) {
    return (
      <div className={frameClass}>
        <div className="flex aspect-[9/16] w-full items-center justify-center rounded-[20px] bg-white/5 p-6 text-center text-xs leading-5 text-white/70">
          The quick preview couldn&apos;t load here. Your video file is on its way.
        </div>
      </div>
    );
  }
  if (!inputProps) {
    return (
      <div className={frameClass}>
        <div className="aspect-[9/16] w-full animate-pulse rounded-[20px] bg-white/10" />
      </div>
    );
  }
  const sb = inputProps.storyboard;
  return (
    <>
      <div className={frameClass}>
        <Player
          ref={playerRef}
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
      </div>
      <SpotifySoundtrackBox player={spotify} />
    </>
  );
}
