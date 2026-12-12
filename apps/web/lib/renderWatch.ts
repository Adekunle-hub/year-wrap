"use client";

import type { StoryboardResponse } from "@/lib/types";

/**
 * The movie being rendered in this tab, kept across pages (sessionStorage)
 * so the person can read the wall while it renders: RenderWatcher (root
 * layout) keeps checking and tells them when it's ready, and the preview
 * page picks the same render back up instead of starting a new one.
 */
export type WatchedRender = {
  sessionId: string;
  jobId: string;
  storyboard: StoryboardResponse["storyboard"] | null;
  /** The ready popup was shown: don't show it again. */
  announced?: boolean;
  /** They watched it on the preview page (no "ready" popup needed). */
  seen?: boolean;
};

const KEY = "yearwrapped.render";
export const RENDER_WATCH_EVENT = "yearwrapped:render-watch";

export function getWatchedRender(): WatchedRender | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as WatchedRender) : null;
  } catch {
    return null;
  }
}

export function watchRender(value: WatchedRender | null): void {
  try {
    if (value) window.sessionStorage.setItem(KEY, JSON.stringify(value));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    /* private mode / storage full: the preview page still works on its own */
  }
  window.dispatchEvent(new Event(RENDER_WATCH_EVENT));
}

export function markRenderAnnounced(jobId: string): void {
  const current = getWatchedRender();
  if (current?.jobId === jobId && !current.announced) watchRender({ ...current, announced: true });
}

/**
 * "Create My Movie" was pressed: the next preview visit makes a new movie.
 * Until then, revisiting or reloading the preview shows the one already made
 * (rendering again took a minute or two for nothing).
 */
export function startNewMovie(sessionId: string): void {
  if (getWatchedRender()?.sessionId === sessionId) watchRender(null);
}

export function markRenderSeen(jobId: string): void {
  const current = getWatchedRender();
  if (current?.jobId === jobId && !current.seen) watchRender({ ...current, announced: true, seen: true });
}
