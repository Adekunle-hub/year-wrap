"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Minus, Pause, Play, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { mediaFileUrl } from "@/lib/api-client";
import { formatTime } from "@/lib/spotifyPlayer";
import type { Soundtrack } from "@/lib/types";
import { MAX_SOUNDTRACK_MB, uploadMediaWithRetry } from "@/lib/upload";

/** How much plays when the person presses "Listen". */
const LISTEN_MS = 20_000;

function readDurationMs(file: File): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = document.createElement("audio");
    audio.preload = "metadata";
    const url = URL.createObjectURL(file);
    audio.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : null);
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    audio.src = url;
  });
}

function titleFrom(filename: string): string {
  const base = filename.replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[_]+/g, " ").trim();
  return (base || "My soundtrack").slice(0, 120);
}

/**
 * "Use your own audio": upload a song, recitation or recording the person
 * has. Unlike a Spotify pick, it is mixed into the movie file itself, so it
 * plays in the download and wherever the video is shared.
 */
export function OwnAudioUpload({ sessionId, onUploaded, disabled }: { sessionId: string; onUploaded: (track: Soundtrack) => void; disabled?: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("audio/") && !/\.(mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(file.name)) {
      toast.error("That isn't an audio file. Try an MP3 or M4A.");
      return;
    }
    if (file.size > MAX_SOUNDTRACK_MB * 1024 * 1024) {
      toast.error(`That file is over ${MAX_SOUNDTRACK_MB} MB. Try a shorter or smaller one.`);
      return;
    }
    setProgress(0);
    try {
      const [durationMs, uploaded] = await Promise.all([
        readDurationMs(file),
        uploadMediaWithRetry(sessionId, file, "audio", "soundtrack", (pct) => setProgress(Math.round(pct))),
      ]);
      const startMs = durationMs && durationMs > 90_000 ? Math.min(Math.round((durationMs * 0.3) / 5_000) * 5_000, durationMs - 30_000) : 0;
      onUploaded({
        provider: "upload",
        trackId: uploaded.assetId,
        audioAssetId: uploaded.assetId,
        audioUrl: mediaFileUrl(uploaded.storagePath),
        title: titleFrom(file.name),
        artist: "",
        durationMs,
        startMs,
        clipMs: 30_000,
      });
    } catch (err) {
      toast.error(err instanceof Error && err.message ? err.message : "We couldn't upload that file. Please try again.");
    } finally {
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const busy = progress !== null;
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || busy}
        className="flex w-full items-center gap-3 rounded-[8px] border border-dashed border-primary/40 bg-primary/[0.03] px-4 py-3 text-left transition hover:bg-primary/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-70"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {busy ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <Upload aria-hidden="true" className="size-4" />}
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium text-foreground">
            {busy ? `Uploading your audio… ${progress}%` : "Use your own audio file"}
          </span>
          <span className="block text-xs leading-5 text-muted-foreground">
            MP3 or M4A, up to {MAX_SOUNDTRACK_MB} MB. It plays inside your movie, so it stays in the download and when you share it.
          </span>
        </span>
      </button>
    </>
  );
}

/** Choose where an uploaded file starts; it then plays through the whole movie. */
export function OwnAudioPartPicker({
  soundtrack,
  onChange,
}: {
  soundtrack: Soundtrack;
  onChange: (part: { startMs: number; clipMs: number }) => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [loadedMs, setLoadedMs] = useState<number | null>(null);
  const [positionMs, setPositionMs] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const songMs = soundtrack.durationMs ?? loadedMs;
  const startMs = Math.max(0, Math.min(soundtrack.startMs ?? 0, songMs ? Math.max(0, songMs - 5_000) : 0));
  const listening = positionMs !== null;

  // Stop at the end of the listening window.
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => {
      const now = audio.currentTime * 1000;
      if (now >= startMs + LISTEN_MS) {
        audio.pause();
        setPositionMs(null);
      } else setPositionMs(now);
    };
    audio.addEventListener("timeupdate", onTime);
    return () => audio.removeEventListener("timeupdate", onTime);
  }, [startMs]);

  const stop = () => {
    audioRef.current?.pause();
    setPositionMs(null);
  };

  const listen = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (listening) return stop();
    audio.currentTime = startMs / 1000;
    setPositionMs(startMs);
    audio.play().catch(() => {
      setPositionMs(null);
      setFailed(true);
    });
  };

  const setStart = (ms: number) => {
    const limit = songMs ? Math.max(0, songMs - 5_000) : 0;
    const start = Math.max(0, Math.min(Math.round(ms), limit));
    onChange({ startMs: start, clipMs: soundtrack.clipMs ?? 30_000 });
    if (listening && audioRef.current) audioRef.current.currentTime = start / 1000;
  };

  const left = songMs ? (startMs / songMs) * 100 : 0;
  const width = songMs ? Math.min(100 - left, (LISTEN_MS / songMs) * 100) : 0;
  const progress = listening && positionMs !== null ? Math.min(100, Math.max(0, ((positionMs - startMs) / LISTEN_MS) * 100)) : 0;

  return (
    <div className="rounded-[8px] border border-border bg-background px-3.5 py-3">
      {soundtrack.audioUrl && (
        <audio
          ref={audioRef}
          src={soundtrack.audioUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d)) setLoadedMs(Math.round(d * 1000));
          }}
          onEnded={() => setPositionMs(null)}
          onError={() => setFailed(true)}
        />
      )}
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate text-sm font-semibold text-foreground">{soundtrack.title}</p>
        <p className="shrink-0 text-xs tabular-nums text-muted-foreground" aria-live="polite">
          Starts at {formatTime(startMs)}
        </p>
      </div>

      {songMs ? (
        <>
          <div className="relative mt-3 h-9">
            <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-2 -translate-y-1/2 rounded-full bg-muted" />
            <div
              aria-hidden="true"
              className="absolute top-1/2 h-4 min-w-2 -translate-y-1/2 overflow-hidden rounded-md bg-primary/80"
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
              onChange={(e) => setStart(Number(e.target.value) * 1000)}
              aria-label="Where your audio starts in the movie"
              aria-valuetext={`Starts at ${formatTime(startMs)}`}
              className="song-part-range absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent"
            />
          </div>
          <div className="mt-0.5 flex justify-between text-[10px] tabular-nums text-muted-foreground">
            <span>0:00</span>
            <span>{formatTime(songMs)}</span>
          </div>
        </>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Fine-tune the start" className="flex gap-1 rounded-lg bg-muted p-0.5">
          <button type="button" onClick={() => setStart(startMs - 5_000)} className="flex items-center gap-0.5 rounded-md px-2 py-1 text-xs font-medium tabular-nums text-muted-foreground hover:bg-background hover:text-foreground">
            <Minus aria-hidden="true" className="size-3" />5s
          </button>
          <button type="button" onClick={() => setStart(startMs + 5_000)} className="flex items-center gap-0.5 rounded-md px-2 py-1 text-xs font-medium tabular-nums text-muted-foreground hover:bg-background hover:text-foreground">
            <Plus aria-hidden="true" className="size-3" />5s
          </button>
        </div>
        <Button type="button" variant="secondary" size="sm" onClick={listen} disabled={failed || !soundtrack.audioUrl}>
          {listening ? <Pause aria-hidden="true" className="size-3.5" /> : <Play aria-hidden="true" className="size-3.5" />}
          {listening ? "Stop" : "Listen from here"}
        </Button>
      </div>
      <p className="mt-2.5 text-[11px] leading-5 text-muted-foreground">
        {failed
          ? "We couldn't play the file here, but it's saved and will be in your movie."
          : "It plays from here through your whole movie, built into the video file."}
      </p>
    </div>
  );
}
