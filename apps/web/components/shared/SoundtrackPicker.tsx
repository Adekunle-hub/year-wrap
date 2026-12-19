"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Music2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api-client";
import type { Soundtrack } from "@/lib/types";
import { useJourneyStore } from "@/store/journeyStore";
import { DEFAULT_CLIP_MS } from "@/lib/spotifyPlayer";
import { SongPartPicker, defaultStartMs } from "./SongPartPicker";
import { OwnAudioPartPicker, OwnAudioUpload } from "./OwnAudioPicker";

function formatDuration(ms: number | null | undefined): string | null {
  if (!ms) return null;
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

type SearchState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "results"; tracks: Soundtrack[] }
  | { kind: "error"; message: string };

/**
 * "Song of your year": search Spotify and pick one track, or upload an
 * audio file. The pick is saved as the "soundtrack" answer; the backend adds
 * a soundtrack card to the movie.
 * - Spotify: the preview/share pages play the song beside the video (Spotify
 *   doesn't allow its audio inside a video, so the download has no song).
 * - Own file: mixed into the movie file, so it's in the download too.
 */
let musicStatusRequest: ReturnType<typeof api.musicStatus> | null = null;
function musicStatusOnce() {
  musicStatusRequest ??= api.musicStatus().catch((err: unknown) => {
    musicStatusRequest = null; // ask again next time
    throw err;
  });
  return musicStatusRequest;
}

export function SoundtrackPicker({ sessionId }: { sessionId: string }) {
  const { soundtrack, setSoundtrack } = useJourneyStore();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState<SearchState>({ kind: "idle" });
  const [saving, setSaving] = useState(false);
  const [changing, setChanging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    musicStatusOnce()
      .then((status) => setEnabled(status.enabled))
      .catch(() => setEnabled(false));
  }, []);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSearch({ kind: "loading" });
      api
        .searchMusic(q, controller.signal)
        .then((res) => setSearch({ kind: "results", tracks: res.tracks }))
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          const notConnected = err instanceof Error && err.message === "spotify_not_configured";
          setSearch({ kind: "error", message: notConnected ? "Song search isn't connected yet." : "Spotify didn't answer. Try again in a moment." });
        });
    }, 250);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query]);

  const saveTimer = useRef<number | null>(null);
  const pendingSave = useRef<Record<string, unknown> | null>(null);

  const flushSave = useCallback(() => {
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = null;
    const value = pendingSave.current;
    pendingSave.current = null;
    if (!value) return;
    api
      .submitAnswer({ sessionId, questionId: "soundtrack", answerType: "choice", answerValue: value })
      .catch(() => toast.error("We couldn't save that part of the song. Please try again."));
  }, [sessionId]);

  // Leaving the page (e.g. "Create My Movie") right after a change: send it
  // now rather than lose it.
  useEffect(() => {
    window.addEventListener("pagehide", flushSave);
    return () => {
      window.removeEventListener("pagehide", flushSave);
      flushSave();
    };
  }, [flushSave]);

  const answerFor = (track: Soundtrack) => ({
    provider: track.provider,
    trackId: track.trackId,
    audioAssetId: track.audioAssetId ?? null,
    audioUrl: track.audioUrl ?? null,
    title: track.title,
    artist: track.artist,
    album: track.album ?? null,
    imageUrl: track.imageUrl ?? null,
    externalUrl: track.externalUrl,
    durationMs: track.durationMs ?? null,
    startMs: track.startMs ?? null,
    clipMs: track.clipMs ?? null,
  });

  const choose = async (picked: Soundtrack) => {
    const track =
      picked.provider === "upload" ? picked : { ...picked, clipMs: DEFAULT_CLIP_MS, startMs: defaultStartMs(picked.durationMs) };
    setSaving(true);
    try {
      await api.submitAnswer({ sessionId, questionId: "soundtrack", answerType: "choice", answerValue: answerFor(track) });
      setSoundtrack(track);
      setChanging(false);
      setQuery("");
    } catch {
      toast.error("We couldn't save that song. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  // Dragging the part slider: update at once, save once it settles.
  const changePart = (part: { startMs: number; clipMs: number }) => {
    if (!soundtrack) return;
    const next = { ...soundtrack, ...part };
    setSoundtrack(next);
    pendingSave.current = answerFor(next);
    if (saveTimer.current) window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(flushSave, 250);
  };

  const remove = async () => {
    setSaving(true);
    try {
      await api.submitAnswer({ sessionId, questionId: "soundtrack", answerType: "skip", answerValue: {} });
      setSoundtrack(null);
      setChanging(true);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    } catch {
      toast.error("We couldn't remove that song. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const showSearch = !soundtrack || changing;
  // An empty box shows nothing, whatever the last search returned.
  const results: SearchState = query.trim() ? search : { kind: "idle" };

  return (
    <div className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <Label htmlFor="soundtrack-search" className="text-sm font-semibold text-foreground">
          Song of your year <span className="font-normal text-muted-foreground">Optional</span>
        </Label>
        <span className="text-[11px] text-muted-foreground">Spotify or your own file</span>
      </div>

      {soundtrack && !changing && (
        <div className="space-y-2 rounded-[10px] border border-primary/30 bg-primary/[0.04] p-2.5">
          {soundtrack.provider === "upload" ? (
            <OwnAudioPartPicker soundtrack={soundtrack} onChange={changePart} />
          ) : (
            <SongPartPicker soundtrack={soundtrack} onChange={changePart} />
          )}
          <div className="flex items-start justify-between gap-2 px-1.5 pb-0.5">
            <p className="min-w-0 pt-1.5 text-xs leading-5 text-muted-foreground">
              {soundtrack.provider === "upload" ? (
                <>
                  <span className="font-medium text-foreground">{soundtrack.title}</span> is built into your movie, so it plays in the download and wherever you share it.
                </>
              ) : (
                <>
                  Your movie opens with <span className="font-medium text-foreground">{soundtrack.title}</span>, and your part plays beside the video on our pages.
                  Spotify doesn&apos;t allow its songs inside a video file, so the download is silent. To keep the sound in the download, use your own audio file instead.
                </>
              )}
            </p>
            <div className="flex shrink-0 gap-1">
              <Button type="button" variant="ghost" size="sm" onClick={() => setChanging(true)} disabled={saving}>
                Change
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={saving} aria-label={`Remove ${soundtrack.title}`}>
                <X aria-hidden="true" className="size-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {showSearch && <OwnAudioUpload sessionId={sessionId} onUploaded={choose} disabled={saving} />}

      {showSearch && enabled === false && (
        <div className="flex items-start gap-3 rounded-[8px] border border-dashed border-border bg-background px-4 py-3 text-left">
          <Music2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          <p className="text-xs leading-5 text-muted-foreground">
            Song search isn&apos;t available right now. Your movie will still be made.
            {process.env.NODE_ENV === "development" && (
              <span className="mt-1 block font-mono text-[11px]">Dev: set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET in services/backend/.env, then restart the backend.</span>
            )}
          </p>
        </div>
      )}

      {showSearch && enabled !== false && (
        <div className="space-y-2">
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              ref={inputRef}
              id="soundtrack-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
              }}
              placeholder="Search a song or artist on Spotify"
              autoComplete="off"
              maxLength={100}
              disabled={enabled === null}
              aria-controls="soundtrack-results"
              className="h-12 w-full rounded-[8px] border border-border bg-background pl-10 pr-10 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
            {results.kind === "loading" && (
              <Loader2 aria-hidden="true" className="absolute right-3.5 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
            )}
          </div>

          <div id="soundtrack-results" aria-live="polite">
            {results.kind === "error" && <p className="px-1 text-xs text-muted-foreground">{results.message}</p>}
            {results.kind === "results" && results.tracks.length === 0 && (
              <p className="px-1 text-xs text-muted-foreground">No songs found for “{query.trim()}”.</p>
            )}
            {results.kind === "results" && results.tracks.length > 0 && (
              <ul aria-label="Spotify results" className="max-h-80 divide-y divide-border overflow-y-auto rounded-[8px] border border-border bg-background">
                {results.tracks.map((track) => (
                  <li key={track.trackId}>
                    <button
                      type="button"
                      onClick={() => choose(track)}
                      disabled={saving}
                      className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-muted focus-visible:bg-muted focus-visible:outline-none disabled:opacity-60"
                    >
                      {track.thumbUrl || track.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- Spotify CDN art, tiny thumbnail
                        <img src={track.thumbUrl ?? track.imageUrl ?? ""} alt="" width={44} height={44} loading="lazy" decoding="async" className="size-11 shrink-0 rounded-md object-cover" />
                      ) : (
                        <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-secondary"><Music2 aria-hidden="true" className="size-4 text-muted-foreground" /></span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-medium text-foreground">{track.title}</span>
                          {track.explicit && (
                            <span aria-label="Explicit" className="shrink-0 rounded-[3px] bg-muted-foreground/70 px-1 text-[9px] font-bold leading-[14px] text-background">E</span>
                          )}
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {track.artist}
                          {track.album ? ` · ${track.album}` : ""}
                        </span>
                      </span>
                      {formatDuration(track.durationMs) && (
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{formatDuration(track.durationMs)}</span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {soundtrack && changing && (
            <button type="button" onClick={() => setChanging(false)} className="px-1 text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Keep {soundtrack.title}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
