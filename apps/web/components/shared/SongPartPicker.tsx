"use client";

import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Soundtrack } from "@/lib/types";
import {
  CLIP_LENGTHS_MS,
  DEFAULT_CLIP_MS,
  formatTime,
  isPreviewOnly,
  mountSpotifyPlayer,
  type SpotifyController,
  type SpotifyPlayback,
} from "@/lib/spotifyPlayer";

/** Where a new pick starts: about a third of the way in, where choruses tend to be. */
export function defaultStartMs(durationMs: number | null | undefined, clipMs = DEFAULT_CLIP_MS): number {
  if (!durationMs || durationMs <= clipMs) return 0;
  const third = Math.round((durationMs * 0.3) / 5_000) * 5_000;
  return Math.min(third, durationMs - clipMs);
}

/**
 * Pick the part of the song (15, 20 or 30 seconds) that plays with the
 * movie, and hear it. Spotify's player does the playing; we seek it to the
 * start of the part and pause it at the end.
 */
export function SongPartPicker({
  soundtrack,
  onChange,
}: {
  soundtrack: Soundtrack;
  onChange: (part: { startMs: number; clipMs: number }) => void;
}) {
  const playerRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SpotifyController | null>(null);
  const listeningRef = useRef(false);
  const lastSeekRef = useRef(0);
  const partRef = useRef({ startMs: 0, clipMs: DEFAULT_CLIP_MS });
  const durationRef = useRef(soundtrack.durationMs);
  const [playback, setPlayback] = useState<SpotifyPlayback | null>(null);
  const [listening, setListening] = useState(false);
  const [playerFailed, setPlayerFailed] = useState(false);

  const clipMs = soundtrack.clipMs ?? DEFAULT_CLIP_MS;
  const songMs = soundtrack.durationMs ?? (playback && !isPreviewOnly(playback, soundtrack.durationMs) ? playback.duration : null);
  const maxStart = songMs ? Math.max(0, songMs - clipMs) : 0;
  const startMs = Math.min(soundtrack.startMs ?? defaultStartMs(songMs, clipMs), maxStart);
  const previewOnly = isPreviewOnly(playback, soundtrack.durationMs);
  useEffect(() => {
    partRef.current = { startMs, clipMs };
    durationRef.current = soundtrack.durationMs;
  }, [startMs, clipMs, soundtrack.durationMs]);

  const stopListening = () => {
    listeningRef.current = false;
    setListening(false);
  };

  useEffect(() => {
    if (!playerRef.current) return;
    return mountSpotifyPlayer(playerRef.current, soundtrack.trackId, {
      onReady: (c) => {
        controllerRef.current = c;
      },
      onPlayback: (p) => {
        setPlayback(p);
        if (!listeningRef.current) return;
        if (isPreviewOnly(p, durationRef.current)) {
          // Only Spotify's 30s preview: positions aren't the song's, so the
          // chosen part can't be played here. Stop; the note explains why.
          controllerRef.current?.pause();
          stopListening();
          return;
        }
        const { startMs: start, clipMs: clip } = partRef.current;
        if (p.isPaused) return;
        if (p.position >= start + clip) {
          controllerRef.current?.pause();
          stopListening();
          return;
        }
        // Before the part (just started): jump to it. Spotify drops a seek
        // sent while it's still starting, so retry at most once a second.
        const now = Date.now();
        if (p.position < start - 1_500 && now - lastSeekRef.current > 1_000) {
          lastSeekRef.current = now;
          controllerRef.current?.seek(start / 1000);
        }
      },
      onError: () => setPlayerFailed(true),
    });
  }, [soundtrack.trackId]);

  const listen = () => {
    const controller = controllerRef.current;
    if (!controller) return;
    if (listening) {
      controller.pause();
      stopListening();
      return;
    }
    listeningRef.current = true;
    setListening(true);
    lastSeekRef.current = 0;
    if (playback && !playback.isPaused) controller.seek(startMs / 1000);
    else controller.play(); // onPlayback moves it to the part
  };

  const setPart = (next: { startMs?: number; clipMs?: number }) => {
    const clip = next.clipMs ?? clipMs;
    const limit = songMs ? Math.max(0, songMs - clip) : 0;
    const start = Math.max(0, Math.min(next.startMs ?? startMs, limit));
    onChange({ startMs: start, clipMs: clip });
    if (listeningRef.current) controllerRef.current?.seek(start / 1000);
  };

  const left = songMs ? (startMs / songMs) * 100 : 0;
  const width = songMs ? Math.min(100 - left, (clipMs / songMs) * 100) : 0;
  const progress =
    listening && playback && playback.position >= startMs && playback.position <= startMs + clipMs
      ? Math.min(100, ((playback.position - startMs) / clipMs) * 100)
      : 0;

  return (
    <div className="space-y-3">
      {playerFailed ? (
        <a href={soundtrack.externalUrl ?? undefined} target="_blank" rel="noreferrer" className="block rounded-[8px] border border-border bg-card px-4 py-3 text-sm font-medium text-foreground hover:bg-muted">
          {soundtrack.title} · {soundtrack.artist} <span className="text-muted-foreground">on Spotify</span>
        </a>
      ) : (
        <div ref={playerRef} className="min-h-20 overflow-hidden rounded-[8px]" />
      )}

      {songMs ? (
        <div className="rounded-[8px] border border-border bg-background px-3.5 py-3">
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-sm font-semibold text-foreground">Pick your part</p>
            <p className="text-xs tabular-nums text-muted-foreground" aria-live="polite">
              {formatTime(startMs)} – {formatTime(startMs + clipMs)}
            </p>
          </div>

          <div className="relative mt-3 h-9">
            <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-muted" />
            <div
              aria-hidden="true"
              className="absolute top-1/2 h-4 -translate-y-1/2 overflow-hidden rounded-md bg-primary/80"
              style={{ left: `${left}%`, width: `${width}%` }}
            >
              <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
            </div>
            <input
              type="range"
              min={0}
              max={Math.round(songMs / 1000)}
              step={1}
              value={Math.round(startMs / 1000)}
              // The range spans the whole song so the handle sits at the start of the
              // highlighted part; setPart() keeps the part inside the song.
              onChange={(e) => setPart({ startMs: Number(e.target.value) * 1000 })}
              aria-label="Start of the part that plays with your movie"
              aria-valuetext={`Starts at ${formatTime(startMs)}, ends at ${formatTime(startMs + clipMs)}`}
              className="song-part-range absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent"
            />
          </div>
          <div className="mt-0.5 flex justify-between text-[10px] tabular-nums text-muted-foreground">
            <span>0:00</span>
            <span>{formatTime(songMs)}</span>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Length of the part" className="flex gap-1 rounded-lg bg-muted p-0.5">
              {CLIP_LENGTHS_MS.map((ms) => (
                <button
                  key={ms}
                  type="button"
                  aria-pressed={clipMs === ms}
                  onClick={() => setPart({ clipMs: ms })}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium tabular-nums transition ${clipMs === ms ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {ms / 1000}s
                </button>
              ))}
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={listen} disabled={playerFailed || previewOnly}>
              {listening ? <Pause aria-hidden="true" className="size-3.5" /> : <Play aria-hidden="true" className="size-3.5" />}
              {listening ? "Stop" : "Listen to this part"}
            </Button>
          </div>

          {previewOnly && (
            <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground">
              Spotify is only playing its 30-second preview here. Log in to Spotify in this browser to hear your part.
              Your choice is still saved, and viewers logged in to Spotify will hear it.
            </p>
          )}
        </div>
      ) : (
        <p className="px-1 text-[11px] leading-5 text-muted-foreground">Choose the song again to pick which part plays.</p>
      )}
    </div>
  );
}
