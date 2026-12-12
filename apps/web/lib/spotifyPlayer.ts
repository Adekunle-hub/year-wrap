"use client";

/*
 * Spotify's iFrame API: their own embed player, controlled from our page.
 * Used by the soundtrack picker ("listen to this part") and the movie pages
 * (play the chosen part beside the video). The audio never leaves Spotify's
 * player: its developer terms forbid putting its music into our video.
 *
 * Listeners logged in to Spotify (usually Premium) get the whole song, so
 * seeking to the chosen part works. Everyone else gets Spotify's own
 * 30-second preview: the player then reports a ~30s duration, and a chosen
 * part can't be played (isPreviewOnly() tells the two apart).
 */

export type SpotifyPlayback = { position: number; duration: number; isPaused: boolean };

export type SpotifyController = {
  play: () => void;
  resume: () => void;
  pause: () => void;
  togglePlay?: () => void;
  /** Seconds. */
  seek: (seconds: number) => void;
  destroy?: () => void;
  addListener: (event: "ready" | "playback_update", cb: (e: { data?: Partial<SpotifyPlayback> }) => void) => void;
};

type SpotifyIFrameAPI = {
  createController: (
    element: HTMLElement,
    options: { uri: string; width?: string | number; height?: string | number },
    callback: (controller: SpotifyController) => void,
  ) => void;
};

declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyIFrameAPI) => void;
    /** Kept on window, not in this module: hot reloads and duplicate module
     *  copies must share it, because Spotify announces itself only once. */
    __yearWrappedSpotify?: { api?: SpotifyIFrameAPI; waiting: Array<(api: SpotifyIFrameAPI) => void>; loading: boolean };
  }
}

export function loadSpotifyIframeApi(): Promise<SpotifyIFrameAPI> {
  const state = (window.__yearWrappedSpotify ??= { waiting: [], loading: false });
  if (state.api) return Promise.resolve(state.api);
  return new Promise((resolve, reject) => {
    state.waiting.push(resolve);
    if (state.loading) return;
    state.loading = true;
    window.onSpotifyIframeApiReady = (api) => {
      state.api = api;
      state.waiting.splice(0).forEach((done) => done(api));
    };
    const script = document.createElement("script");
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.async = true;
    script.onerror = () => {
      state.loading = false;
      state.waiting.length = 0;
      reject(new Error("Spotify player failed to load"));
    };
    document.body.appendChild(script);
  });
}

/**
 * Mounts Spotify's player for a track inside `container` (replacing its
 * children). Returns a cleanup function. `onPlayback` receives positions in
 * milliseconds.
 */
export function mountSpotifyPlayer(
  container: HTMLElement,
  trackId: string,
  handlers: {
    onReady?: (controller: SpotifyController) => void;
    onPlayback?: (playback: SpotifyPlayback) => void;
    onError?: () => void;
  },
  height = 80,
): () => void {
  let cancelled = false;
  let controller: SpotifyController | null = null;
  const host = document.createElement("div");
  container.replaceChildren(host);

  loadSpotifyIframeApi()
    .then((api) => {
      if (cancelled) return;
      api.createController(host, { uri: `spotify:track:${trackId}`, width: "100%", height }, (c) => {
        if (cancelled) {
          c.destroy?.();
          return;
        }
        controller = c;
        c.addListener("playback_update", (e) => {
          const d = e.data;
          if (!d || typeof d.position !== "number") return;
          handlers.onPlayback?.({ position: d.position, duration: d.duration ?? 0, isPaused: d.isPaused ?? true });
        });
        handlers.onReady?.(c);
      });
    })
    .catch(() => {
      if (!cancelled) handlers.onError?.();
    });

  return () => {
    cancelled = true;
    controller?.destroy?.();
    controller = null;
  };
}

/** Spotify is playing its 30s preview, not the whole song (not logged in, or no Premium). */
export function isPreviewOnly(playback: SpotifyPlayback | null, trackDurationMs: number | null | undefined): boolean {
  if (!playback || !playback.duration || !trackDurationMs) return false;
  return playback.duration < trackDurationMs - 5_000 && playback.duration <= 31_000;
}

export const CLIP_LENGTHS_MS = [15_000, 20_000, 30_000] as const;
export const DEFAULT_CLIP_MS = 30_000;

export function formatTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
