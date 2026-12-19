"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api, resolveApiUrl } from "@/lib/api-client";
import { getBrowserRender, startBrowserRender, subscribeBrowserRender } from "@/lib/browserRender";
import { getWatchedRender, markRenderSeen, watchRender } from "@/lib/renderWatch";
import type { RenderJobStatus, StoryboardResponse } from "@/lib/types";

export type PreviewStage = "working" | "rendering" | "ready" | "failed";
const QUEUED_HINT_SECONDS = 15;

export function useMoviePreview(sessionId: string) {
  const [stage, setStage] = useState<PreviewStage>("working");
  const [statusText, setStatusText] = useState("Looking back at your year…");
  const [storyboard, setStoryboard] = useState<StoryboardResponse["storyboard"] | null>(null);
  const [renderJobId, setRenderJobId] = useState<string | null>(null);
  const [renderStatus, setRenderStatus] = useState<RenderJobStatus | null>(null);
  const [progress, setProgress] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [queuedForSec, setQueuedForSec] = useState(0);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  /** This browser is making the movie file (MOVIE_RENDERER=browser). */
  const [inBrowser, setInBrowser] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    void (async () => {
      // Back from the wall, a reload or a revisit: show the render already
      // made (or still running) for this movie instead of planning and
      // rendering it again. "Create My Movie" clears this (startNewMovie).
      const watched = getWatchedRender();
      if (watched?.sessionId === sessionId) {
        await Promise.resolve();
        setStoryboard(watched.storyboard);
        setRenderJobId(watched.jobId);
        setStage("rendering");
        return;
      }
      try {
        setStatusText("Crunching the numbers…");
        await api.computeStatistics(sessionId).catch(() => undefined);

        setStatusText("Writing your story…");
        const storyboardResponse = await api.generateStoryboard(sessionId);
        setStoryboard(storyboardResponse.storyboard);

        setStatusText("Sending it to the editing room…");
        const job = await api.requestRender(sessionId);
        watchRender({ sessionId, jobId: job.id, storyboard: storyboardResponse.storyboard });
        setRenderJobId(job.id);
        setStage("rendering");
      } catch (error) {
        setStage("failed");
        setErrorMessage(error instanceof Error ? error.message : "Something went wrong generating your movie.");
      }
    })();
  }, [sessionId]);

  useEffect(() => {
    if (!renderJobId || stage !== "rendering") return;
    let cancelled = false;
    let elapsed = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const schedule = (delay: number) => {
      timer = setTimeout(poll, delay);
    };

    const poll = async () => {
      try {
        const status = await api.getRenderStatus(renderJobId);
        if (cancelled) return;
        if (status.made_in_browser && (status.status === "queued" || status.status === "processing")) {
          // No render server: this page makes the file (carries on if they browse the site).
          setInBrowser(true);
          startBrowserRender(renderJobId);
        }
        const local = getBrowserRender(renderJobId);
        const makingHere = local !== null && local.phase !== "failed" && status.status !== "completed";
        setRenderStatus(makingHere ? "processing" : status.status);
        // Backend reports 0-1; the progress bar and label are 0-100.
        setProgress(Math.round(((makingHere && local ? local.progress : status.progress) ?? 0) * 100));
        if (status.status === "queued") {
          elapsed += 2;
          setQueuedForSec(elapsed);
        }
        if (status.status === "completed") {
          // They're looking at it: no "your movie is ready" popup needed.
          markRenderSeen(renderJobId);
          setDownloadUrl(status.download_url ? resolveApiUrl(status.download_url) : null);
          setStage("ready");
          return;
        }
        if (["failed", "cancelled", "expired"].includes(status.status)) {
          setErrorMessage(status.error_message ?? "The render didn't finish.");
          setStage("failed");
          return;
        }
        schedule(2000);
      } catch {
        if (!cancelled) schedule(3000);
      }
    };

    // Progress straight from this browser's render, between polls.
    const unsubscribe = subscribeBrowserRender((local) => {
      if (cancelled || local.jobId !== renderJobId) return;
      if (local.phase === "failed") {
        cancelled = true;
        if (timer) clearTimeout(timer);
        setErrorMessage(local.error ?? "Making the movie file stopped.");
        setStage("failed");
        return;
      }
      setRenderStatus("processing");
      setProgress(Math.round(local.progress * 100));
      if (local.phase === "done") {
        if (timer) clearTimeout(timer);
        void poll();
      }
    });

    void poll();
    return () => {
      cancelled = true;
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [renderJobId, stage]);

  const retry = async () => {
    setStage("working");
    setErrorMessage(null);
    setQueuedForSec(0);
    setShareUrl(null);
    setCopied(false);
    try {
      const job = await api.requestRender(sessionId);
      watchRender({ sessionId, jobId: job.id, storyboard });
      setRenderJobId(job.id);
      setStage("rendering");
    } catch (error) {
      setStage("failed");
      setErrorMessage(error instanceof Error ? error.message : "Couldn't start the render.");
    }
  };

  const createShareLink = async () => {
    if (!renderJobId) return;
    try {
      const response = await api.share(sessionId, renderJobId);
      setShareUrl(`${window.location.origin}${response.share_url_path}`);
    } catch {
      toast.error("We couldn't create a share link. Please try again.");
    }
  };

  const copyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Your browser couldn't copy the link. You can select and copy it instead.");
    }
  };

  return {
    stage,
    statusText,
    storyboard,
    renderJobId,
    renderStatus,
    progress,
    downloadUrl,
    errorMessage,
    queuedForSec,
    queuedHintSeconds: QUEUED_HINT_SECONDS,
    inBrowser,
    shareUrl,
    copied,
    retry,
    createShareLink,
    copyShareLink,
  };
}
