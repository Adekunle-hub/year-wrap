"use client";

import { Clapperboard, Loader2, Play } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api-client";
import { getWatchedRender, markRenderAnnounced, RENDER_WATCH_EVENT, type WatchedRender } from "@/lib/renderWatch";

type Phase = { kind: "rendering"; progress: number } | { kind: "ready" } | { kind: "failed" };

/**
 * Lives in the root layout. While a movie renders and the person is on
 * another page (the wall), it keeps checking, shows a small "rendering · 42%"
 * pill, and when the movie is done asks: watch it now, or keep reading?
 */
export function RenderWatcher() {
  const pathname = usePathname();
  const router = useRouter();
  const [watched, setWatched] = useState<WatchedRender | null>(null);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [askOpen, setAskOpen] = useState(false);

  useEffect(() => {
    const read = () => setWatched(getWatchedRender());
    read();
    window.addEventListener(RENDER_WATCH_EVENT, read);
    return () => window.removeEventListener(RENDER_WATCH_EVENT, read);
  }, []);

  const moviePath = watched ? `/preview/${watched.sessionId}` : null;
  // The preview page shows its own progress; elsewhere, this takes over.
  const active = Boolean(watched && !watched.seen && pathname !== moviePath);
  const jobId = active ? watched?.jobId : undefined;
  const announced = Boolean(watched?.announced);

  useEffect(() => {
    if (!jobId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const poll = async () => {
      try {
        const status = await api.getRenderStatus(jobId);
        if (cancelled) return;
        if (status.status === "completed") {
          setPhase({ kind: "ready" });
          if (!announced) setAskOpen(true);
          return;
        }
        if (["failed", "cancelled", "expired"].includes(status.status)) {
          setPhase({ kind: "failed" });
          return;
        }
        setPhase({ kind: "rendering", progress: Math.round((status.progress ?? 0) * 100) });
        timer = setTimeout(poll, 2500);
      } catch {
        if (!cancelled) timer = setTimeout(poll, 4000);
      }
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [jobId, announced]);

  if (!active || !moviePath || !phase || !jobId) return null;

  const answer = (watch: boolean) => {
    markRenderAnnounced(jobId);
    setAskOpen(false);
    if (watch) router.push(moviePath);
  };

  return (
    <>
      <Link
        href={moviePath}
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2.5 rounded-full border border-border bg-card/95 py-2 pl-3 pr-4 text-sm font-medium text-foreground shadow-lg backdrop-blur transition hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {phase.kind === "rendering" && (
          <>
            <Loader2 aria-hidden="true" className="size-4 animate-spin text-primary" />
            <span>Your movie is rendering</span>
            <span className="font-mono text-xs tabular-nums text-muted-foreground">{phase.progress}%</span>
          </>
        )}
        {phase.kind === "ready" && (
          <>
            <Play aria-hidden="true" className="size-4 fill-primary text-primary" />
            <span>Your movie is ready · Watch</span>
          </>
        )}
        {phase.kind === "failed" && (
          <>
            <Clapperboard aria-hidden="true" className="size-4 text-destructive" />
            <span>Your movie hit a snag · Try again</span>
          </>
        )}
      </Link>

      <Dialog open={askOpen} onOpenChange={(open) => !open && answer(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <p className="caption-micro text-primary">It&apos;s a wrap</p>
            <DialogTitle className="font-display text-2xl tracking-[-0.03em]">Your movie is ready</DialogTitle>
            <DialogDescription>Watch it now, or keep reading. It&apos;ll wait for you in the corner.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => answer(false)}>
              Keep reading
            </Button>
            <Button onClick={() => answer(true)}>
              <Play aria-hidden="true" className="size-4 fill-current" />
              Watch my movie
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
