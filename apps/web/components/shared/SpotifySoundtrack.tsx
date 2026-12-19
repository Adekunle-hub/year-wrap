"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Music2 } from "lucide-react";
import type { Soundtrack } from "@/lib/types";
import { isPreviewOnly, mountSpotifyPlayer, type SpotifyController, type SpotifyPlayback } from "@/lib/spotifyPlayer";

/*
 * The chosen Spotify song, played in Spotify's own embed player beside a
 * movie and started/paused with it (the movie file never contains Spotify
 * audio: Spotify's developer terms forbid it). Shared by the finished video
 * (MovieWithSoundtrack) and the live preview player shown while the file is
 * made (LiveMoviePlayer).
 *
 * If the person picked a part of the song (startMs/clipMs), that part plays
 * and loops while the movie plays. Listeners logged in to Spotify hear it;
 * everyone else only gets Spotify's own 30s preview, which plays as is.
 *
 * Pass null for no soundtrack, or for one the person uploaded themselves:
 * that audio is already in the movie, so nothing plays beside it.
 */
export function useSpotifySoundtrack(soundtrack: Soundtrack | null | undefined) {
  const spotify = soundtrack?.provider === "spotify" ? soundtrack : null;
  const playerHostRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SpotifyController | null>(null);
  const startedRef = useRef(false);
  const moviePlayingRef = useRef(false);
  const lastSeekRef = useRef(0);
  const [failed, setFailed] = useState(false);
  const trackId = spotify?.trackId;
  const startMs = spotify?.startMs;
  const clipMs = startMs != null ? (spotify?.clipMs ?? 30_000) : null;
  const durationMs = spotify?.durationMs;
  const partRef = useRef<{ startMs: number; clipMs: number } | null>(null);
  const durationRef = useRef(durationMs);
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
        // The movie was started before Spotify's player finished loading:
        // start the song now rather than waiting for the next play.
        if (moviePlayingRef.current && !startedRef.current) {
          startedRef.current = true;
          lastSeekRef.current = 0;
          c.play();
        }
      },
      onPlayback: (p: SpotifyPlayback) => {
        const chosen = partRef.current;
        // No part chosen, or only Spotify's preview is available: play as is.
        if (!chosen || isPreviewOnly(p, durationRef.current)) return;
        if (p.isPaused || !moviePlayingRef.current) return;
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
      onError: () => setFailed(true),
    });
  }, [trackId]);

  const onPlay = useCallback(() => {
    moviePlayingRef.current = true;
    const controller = controllerRef.current;
    if (!controller) return;
    if (startedRef.current) {
      controller.resume();
      return;
    }
    startedRef.current = true;
    controller.play(); // onPlayback moves it to the chosen part
    lastSeekRef.current = 0;
  }, []);
  const onPause = useCallback(() => {
    moviePlayingRef.current = false;
    controllerRef.current?.pause();
  }, []);
  const onEnded = useCallback(() => {
    moviePlayingRef.current = false;
    controllerRef.current?.pause();
    startedRef.current = false; // replaying the movie starts the part again
  }, []);

  return { soundtrack: spotify, playerHostRef, failed, onPlay, onPause, onEnded };
}

/** The "Soundtrack · plays with the movie" box holding Spotify's player. */
export function SpotifySoundtrackBox({ player }: { player: ReturnType<typeof useSpotifySoundtrack> }) {
  const { soundtrack, failed, playerHostRef } = player;
  if (!soundtrack) return null;
  return (
    <div className="mt-4 w-full text-left">
      <p className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
        <Music2 aria-hidden="true" className="size-3.5" />
        Soundtrack · plays with the movie
      </p>
      {failed ? (
        <a
          href={soundtrack.externalUrl ?? undefined}
          target="_blank"
          rel="noreferrer"
          className="block rounded-[8px] border border-border bg-card px-4 py-3 text-sm font-medium text-foreground hover:bg-muted"
        >
          {soundtrack.title} · {soundtrack.artist} <span className="text-muted-foreground">on Spotify</span>
        </a>
      ) : (
        <div ref={playerHostRef} className="min-h-20 overflow-hidden rounded-[8px]" />
      )}
    </div>
  );
}
