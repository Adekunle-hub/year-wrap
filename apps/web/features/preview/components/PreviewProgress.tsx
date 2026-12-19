"use client";

import dynamic from "next/dynamic";
import { Clapperboard, Film, Loader2, Play, Sparkles } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { DataListRow } from "@/components/shared/DataListRow";
import { StatusBadge } from "@/components/shared/StatusBadge";
import type { RenderJobStatus, StoryboardResponse } from "@/lib/types";
import { WallWhileYouWait } from "./WallWhileYouWait";

// The player and the movie's code only load once there's a render to show.
const LiveMoviePlayer = dynamic(() => import("./LiveMoviePlayer"), {
  ssr: false,
  loading: () => <div className="aspect-[9/16] w-full animate-pulse rounded-[20px] bg-white/10" />,
});

type PreviewProgressProps = {
  stage: "working" | "rendering";
  statusText: string;
  renderStatus: RenderJobStatus | null;
  progress: number;
  queuedForSec: number;
  queuedHintSeconds: number;
  storyboard: StoryboardResponse["storyboard"] | null;
  /** Once a render exists, the movie plays live in the page while the file is made. */
  jobId: string | null;
  /** This browser makes the file, so the tab must stay open. */
  inBrowser?: boolean;
};

export function PreviewProgress({ stage, statusText, renderStatus, progress, queuedForSec, queuedHintSeconds, storyboard, jobId, inBrowser = false }: PreviewProgressProps) {
  const live = stage === "rendering" && jobId;
  return (
    <section aria-busy="true" className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center py-8 sm:py-12">
      <div className="grid items-center gap-8 md:grid-cols-[1fr_0.9fr] md:gap-12">
        <div>
          <p className="caption-micro mb-3 text-primary">In the editing room</p>
          <h1 role="status" aria-live="polite" className="font-display text-balance text-3xl font-semibold leading-tight tracking-[-0.045em] text-foreground sm:text-4xl">
            {stage === "working" ? statusText : "Your movie is ready to watch."}
          </h1>
          <p className="mt-4 max-w-md text-sm leading-6 text-muted-foreground">
            {live && inBrowser
              ? "Press play: it's playing right here. Your browser is also making the video file you can save and share. Keep this tab open until it's done; you can still look around the site."
              : live
              ? "Press play: it's playing right here. We're also making the video file you can save and share; that finishes in the background."
              : "Your chosen moments and optional story answers are being shaped into a short film."}
          </p>

          {stage === "rendering" && (
            <div className="mt-7 max-w-md rounded-2xl border border-border bg-card p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <Loader2 aria-hidden="true" className="size-4 animate-spin text-primary" strokeWidth={1.8} />
                  Video file for saving and sharing
                </div>
                <StatusBadge status={renderStatus === "completed" ? "complete" : "active"}>
                  {renderStatus ?? "queued"}
                </StatusBadge>
              </div>
              <progress aria-label="Movie render progress" max={100} value={progress} className="movie-progress h-2 w-full overflow-hidden rounded-full" />
              <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{inBrowser ? (progress >= 96 ? "Saving the file" : "Making the file in your browser") : renderStatus === "queued" ? "Waiting for the editor" : "Making the file"}</span>
                <span className="font-mono tabular-nums">{Math.round(progress)}%</span>
              </div>
              <WallWhileYouWait />
              {!inBrowser && renderStatus === "queued" && queuedForSec >= queuedHintSeconds && (
                <p className="mt-4 border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
                  The movie is waiting for the render worker. Keep this tab open and it will continue when the worker is ready.
                </p>
              )}
            </div>
          )}
        </div>

        {live ? (
          <div className="mx-auto w-full max-w-[320px]">
            <p className="mb-2 flex items-center gap-1.5 px-1 text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
              <Play aria-hidden="true" className="size-3.5" />
              Watch it now
            </p>
            <div className="rounded-[28px] border border-border bg-[#17231e] p-2 shadow-[0_20px_60px_rgba(29,41,35,0.18)] sm:p-3">
              <LiveMoviePlayer jobId={jobId} />
            </div>
          </div>
        ) : (
        <div aria-hidden="true" className="relative mx-auto w-full max-w-sm overflow-hidden rounded-[28px] bg-[#18392f] p-5 shadow-[0_24px_65px_rgba(30,67,56,0.19)] sm:p-7">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_90%_10%,rgba(232,187,118,0.28),transparent_36%)]" />
          <div className="relative mb-5 flex items-center justify-between text-white/60">
            <span className="caption-micro !text-[9px] !text-white/65">Your film</span>
            <Clapperboard className="size-4 text-[#e8bb76]" strokeWidth={1.6} />
          </div>
          <div className="relative grid grid-cols-3 gap-2">
            {(storyboard?.scenes.slice(0, 6) ?? Array.from({ length: 6 }, (_, index) => ({ id: `placeholder-${index}`, headline: "" }))).map((scene, index) => (
              <div key={scene.id} className={`relative flex aspect-[4/3] items-end overflow-hidden rounded-lg border border-white/10 p-2 ${index % 3 === 0 ? "bg-[#a87259]" : index % 3 === 1 ? "bg-[#76816b]" : "bg-[#667783]"}`}>
                <span className="absolute inset-0 bg-gradient-to-br from-white/15 via-transparent to-black/25" />
                <span className="relative line-clamp-1 text-[9px] font-medium text-white/90">{scene.headline || "Your moment"}</span>
              </div>
            ))}
          </div>
          <div className="relative mt-5 flex items-center gap-2 border-t border-white/15 pt-4 text-[10px] font-medium uppercase tracking-[0.12em] text-white/65">
            <Sparkles className="size-3.5 text-[#e8bb76]" strokeWidth={1.7} />
            The story is taking shape
          </div>
        </div>
        )}
      </div>

      {storyboard && (
        <Card className="mt-8 w-full rounded-2xl bg-card text-left shadow-sm">
          <CardContent className="p-5 sm:p-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div>
                <p className="caption-micro mb-1 text-primary">Scene list</p>
                <h2 className="text-base font-semibold tracking-tight text-foreground">{storyboard.movieTitle}</h2>
              </div>
              <Film aria-hidden="true" className="size-5 text-muted-foreground" strokeWidth={1.6} />
            </div>
            <ol aria-label="Movie scenes" className="divide-y divide-border">
              {storyboard.scenes.map((scene, index) => (
                <DataListRow
                  key={scene.id}
                  leading={<span className="font-mono tabular-nums text-primary">{String(index + 1).padStart(2, "0")}</span>}
                  title={scene.headline || scene.caption || scene.type}
                />
              ))}
            </ol>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
