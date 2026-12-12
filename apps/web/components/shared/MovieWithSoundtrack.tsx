"use client";

import { useEffect, useRef, useState } from "react";
import { Music2 } from "lucide-react";
import type { Soundtrack } from "@/lib/types";
import { isPreviewOnly, mountSpotifyPlayer, type SpotifyController, type SpotifyPlayback } from "@/lib/spotifyPlayer";

/*
 * The movie file itself has no Spotify audio: Spotify's developer terms
 * forbid putting its music into a video. Instead the chosen track plays in
 * Spotify's own embed player next to the video, started and paused with it
 * through Spotify's iFrame API (lib/spotifyPlayer.ts).
 *
 * If the person picked a part of the song (startMs/clipMs), that part plays
 * and loops while the video plays. Listeners logged in to Spotify hear it;
 * everyone else only gets Spotify's own 30s preview, which plays as is.
 *
 * A soundtrack the person uploaded themselves is already mixed into the
 * movie file: nothing plays beside it.
 */

export function MovieWithSoundtrack({
  src,
  soundtrack,
  ariaLabel,
  maxWidthClass = "max-w-[290px]",
}: {
  src: string;
  soundtrack?: Soundtrack | null;
  ariaLabel: string;
  maxWidthClass?: string;
}) {
  return (
    <MovieWithSpotify
      src={src}
      soundtrack={soundtrack?.provider === "upload" ? null : soundtrack}
      ariaLabel={ariaLabel}
      maxWidthClass={maxWidthClass}
    />
  );
}

function MovieWithSpotify({
  src,
  soundtrack,
  ariaLabel,
  maxWidthClass,
}: {
  src: string;
  soundtrack?: Soundtrack | null;
  ariaLabel: string;
  maxWidthClass: string;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const playerHostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SpotifyController | null>(null);
  const startedRef = useRef(false);
  const lastSeekRef = useRef(0);
  const lastPlaybackRef = useRef<SpotifyPlayback | null>(null);
  const [playerFailed, setPlayerFailed] = useState(false);
  const trackId = soundtrack?.trackId;
  const part =
    soundtrack?.startMs != null ? { startMs: soundtrack.startMs, clipMs: soundtrack.clipMs ?? 30_000 } : null;
  const partRef = useRef(part);
  const durationRef = useRef(soundtrack?.durationMs);
  const startMs = part?.startMs;
  const clipMs = part?.clipMs;
  const durationMs = soundtrack?.durationMs;
  useEffect(() => {
    partRef.current = startMs != null && clipMs != null ? { startMs, clipMs } : null;
    durationRef.current = durationMs;
  }, [startMs, clipMs, durationMs]);

  useEffect(() => {
    if (!trackId || !playerHostRef.current) return;
    startedRef.current = false;
    return mountSpotifyPlayer(playerHostRef.current, trackId, {
      onReady: (c) => {
        controllerRef.current = c;
      },
      onPlayback: (p) => {
        lastPlaybackRef.current = p;
        const chosen = partRef.current;
        // No part chosen, or only Spotify's preview is available: play as is.
        if (!chosen || isPreviewOnly(p, durationRef.current)) return;
        const video = videoRef.current;
        if (p.isPaused || !video || video.paused) return;
        // Keep the song inside the chosen part: jump to its start whenever
        // it's playing before it (the movie just started) or past its end
        // (loop). Spotify drops a seek sent while its player is still starting,
        // so this simply retries, at most once a second, until it lands.
        const outside = p.position < chosen.startMs - 1_500 || p.position >= chosen.startMs + chosen.clipMs;
        const now = Date.now();
        if (outside && now - lastSeekRef.current > 1_000) {
          lastSeekRef.current = now;
          controllerRef.current?.seek(chosen.startMs / 1000);
        }
      },
      onError: () => setPlayerFailed(true),
    });
  }, [trackId]);

  const onPlay = () => {
    const controller = controllerRef.current;
    if (!controller) return;
    if (startedRef.current) {
      controller.resume();
      return;
    }
    startedRef.current = true;
    controller.play(); // onPlayback moves it to the chosen part
    lastSeekRef.current = 0;
  };
  const onPause = () => controllerRef.current?.pause();
  const onEnded = () => {
    controllerRef.current?.pause();
    startedRef.current = false; // replaying the movie starts the part again
  };

  return (
    <div className={`mt-8 flex w-full flex-col items-center ${maxWidthClass}`}>
      <div className="w-full overflow-hidden rounded-[28px] border border-border bg-[#17231e] p-2 shadow-[0_20px_60px_rgba(29,41,35,0.18)] sm:p-3">
        <video
          ref={videoRef}
          controls
          playsInline
          preload="metadata"
          src={`${src}${src.includes("#") ? "" : "#t=0.001"}`}
          onPlay={onPlay}
          onPause={onPause}
          onEnded={onEnded}
          className="aspect-[9/16] w-full rounded-[20px] bg-black"
          aria-label={ariaLabel}
        />
      </div>

      {soundtrack && (
        <div className="mt-4 w-full text-left">
          <p className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
            <Music2 aria-hidden="true" className="size-3.5" />
            Soundtrack · plays with the movie
          </p>
          {playerFailed ? (
            <a
              href={soundtrack.externalUrl ?? undefined}
              target="_blank"
              rel="noreferrer"
              className="block rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground hover:bg-muted"
            >
              {soundtrack.title} · {soundtrack.artist} <span className="text-muted-foreground">on Spotify</span>
            </a>
          ) : (
            <div ref={playerHostRef} className="min-h-20 overflow-hidden rounded-xl" />
          )}
        </div>
      )}
    </div>
  );
}
