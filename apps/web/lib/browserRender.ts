"use client";

import { api, resolveApiUrl } from "@/lib/api-client";
import { movieInputProps } from "@/lib/movieInputProps";

/**
 * Makes a movie's MP4 in this browser (@remotion/web-renderer) and uploads it,
 * for MOVIE_RENDERER=browser: no render server needed.
 *
 * One render at a time, kept in this module rather than a component, so it
 * carries on while the person moves around the site (the wall, back to the
 * movie page). A reload starts it again from the beginning.
 */

export type BrowserRenderState = {
  jobId: string;
  phase: "rendering" | "uploading" | "done" | "failed";
  /** 0-1 */
  progress: number;
  error?: string;
};

type Listener = (state: BrowserRenderState) => void;

let current: BrowserRenderState | null = null;
const listeners = new Set<Listener>();

function set(next: BrowserRenderState) {
  current = next;
  for (const listener of listeners) listener(next);
}

export function getBrowserRender(jobId: string): BrowserRenderState | null {
  return current?.jobId === jobId ? current : null;
}

export function subscribeBrowserRender(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/*
 * Output quality. The movie is laid out at 720x1280; computers draw it 1.5x
 * (1080x1920) for sharp text and photos, phones keep 720p so the render
 * doesn't crawl. The bitrate is as high as the file size allows: Supabase's
 * free plan takes files up to 50 MB, so a long movie gets a lower rate.
 */
const MAX_FILE_BYTES = 44_000_000; // leaves room for the audio and container
const MAX_VIDEO_BITRATE = 8_000_000;
const MIN_VIDEO_BITRATE = 2_500_000;

function outputQuality(durationSeconds: number): { scale: number; videoBitrate: number } {
  const phone = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const scale = phone ? 1 : 1.5;
  const fits = Math.floor((MAX_FILE_BYTES * 8) / Math.max(1, durationSeconds)) - 192_000;
  const ceiling = phone ? 5_000_000 : MAX_VIDEO_BITRATE;
  return { scale, videoBitrate: Math.max(MIN_VIDEO_BITRATE, Math.min(ceiling, fits)) };
}

const UNSUPPORTED =
  "This browser can't make the movie file. Open this page in an up-to-date Chrome, Edge or Firefox on a computer or Android phone, or Safari on iOS 26 or newer.";

/** Starts making this job's movie here, unless it's already being made (or made) in this tab. */
export function startBrowserRender(jobId: string): void {
  if (current?.jobId === jobId && current.phase !== "failed") return;
  set({ jobId, phase: "rendering", progress: 0 });
  void run(jobId).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    set({ jobId, phase: "failed", progress: current?.progress ?? 0, error: `Making the movie file stopped (${message}). Keep this tab open and try again.` });
  });
}

async function run(jobId: string): Promise<void> {
  // Loaded only when a movie is made: the renderer is a large download.
  const [{ renderMediaOnWeb, canRenderMediaOnWeb }, { YearWrappedMovie }, movie] = await Promise.all([
    import("@remotion/web-renderer"),
    import("@movie/compositions/YearWrappedMovie"),
    api.getRenderMovie(jobId),
  ]);
  const inputProps = movieInputProps(movie);
  const sb = inputProps.storyboard;

  let quality = outputQuality(sb.durationFrames / sb.fps);
  const canRender = (scale: number) =>
    canRenderMediaOnWeb({ container: "mp4", videoCodec: "h264", width: Math.round(sb.width * scale), height: Math.round(sb.height * scale) });
  if (!(await canRender(quality.scale)).canRender) {
    // Some devices can't encode 1080p: fall back to the movie's own size.
    if (quality.scale === 1 || !(await canRender(1)).canRender) {
      set({ jobId, phase: "failed", progress: 0, error: UNSUPPORTED });
      return;
    }
    quality = { scale: 1, videoBitrate: Math.min(quality.videoBitrate, 5_000_000) };
  }

  let reported = 0;
  let reportedAt = 0;
  const report = (progress: number) => {
    const now = Date.now();
    if (progress - reported < 0.03 && now - reportedAt < 4000) return;
    reported = progress;
    reportedAt = now;
    // Only for the progress pill on other pages and other tabs; a lost update doesn't matter.
    void api.reportBrowserRenderProgress(jobId, progress).catch(() => undefined);
  };
  report(0.01);

  const { getBlob } = await renderMediaOnWeb({
    composition: {
      id: "YearWrappedMovie",
      component: YearWrappedMovie,
      durationInFrames: Math.max(1, sb.durationFrames),
      fps: sb.fps,
      width: sb.width,
      height: sb.height,
      defaultProps: inputProps,
    },
    inputProps,
    container: "mp4",
    videoCodec: "h264",
    scale: quality.scale,
    videoBitrate: quality.videoBitrate,
    audioBitrate: 160_000,
    // Photos come from cloud storage: allow time for a slow phone connection.
    delayRenderTimeoutInMilliseconds: 90_000,
    onProgress: ({ progress }) => {
      // The last few percent are the upload.
      const shown = progress * 0.95;
      set({ jobId, phase: "rendering", progress: shown });
      report(shown);
    },
  });
  const blob = await getBlob();

  set({ jobId, phase: "uploading", progress: 0.96 });
  try {
    // Straight to storage, then tell the backend it's there.
    const target = await api.browserMovieUploadUrl(jobId);
    const sent = await fetch(resolveApiUrl(target.upload_url), {
      method: target.method,
      body: blob,
      headers: { "content-type": "video/mp4" },
    });
    if (!sent.ok) throw new Error(`upload failed with ${sent.status}`);
    await api.completeBrowserMovie(jobId, target.path);
  } catch (error) {
    // Another tab may have finished it first.
    const status = await api.getRenderStatus(jobId).catch(() => null);
    if (status?.status !== "completed") throw error;
  }
  set({ jobId, phase: "done", progress: 1 });
}
