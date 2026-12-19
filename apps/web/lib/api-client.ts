"use client";

import type {
  MediaAssetResponse,
  PublicMovieResponse,
  RenderMovieResponse,
  RenderStatusResponse,
  SessionResponse,
  Soundtrack,
  StatisticsResponse,
  StoryboardResponse,
  WallNote,
  WallPage,
} from "./types";

/**
 * Talks to services/backend's FastAPI app (see app/api/v1/*.py), not a
 * Next.js API route — this app owns no backend logic anymore (PRD v2's
 * Python/FastAPI/Celery/Redis pivot).
 *
 * By default the backend is reached through this site's own address:
 * next.config.ts forwards /api/v1/* to API_PROXY_TARGET. That keeps the
 * guest-session cookie a same-site cookie, which browsers send; once the site
 * and the backend live on different domains (vercel.app / onrender.com), a
 * cross-site SameSite=Lax cookie is never sent and every request would fail.
 * NEXT_PUBLIC_API_BASE_URL still calls a backend directly when set.
 */
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "";
const API_V1 = `${API_BASE_URL}/api/v1`;

/** Builds a browser-loadable URL for a local-storage-backed media/thumbnail path (see services/backend's media/storage.py `download_url_for`). */
export function mediaFileUrl(storagePath: string): string {
  return `${API_BASE_URL}/api/v1/media/file?path=${encodeURIComponent(storagePath)}`;
}

/** Resolves a backend-relative URL (e.g. a render job's download_url) against API_BASE_URL; passes absolute URLs through unchanged. */
export function resolveApiUrl(pathOrUrl: string): string {
  return pathOrUrl.startsWith("http") ? pathOrUrl : `${API_BASE_URL}${pathOrUrl}`;
}

const DEFAULT_TIMEOUT_MS = 20_000;

/** The caller's signal (if any) plus a timeout, so a hung request can't stall a polling loop forever. */
function withTimeout(signal: AbortSignal | null | undefined, ms: number): AbortSignal | undefined {
  if (typeof AbortSignal === "undefined" || typeof AbortSignal.timeout !== "function") return signal ?? undefined;
  const timeout = AbortSignal.timeout(ms);
  if (!signal) return timeout;
  return typeof AbortSignal.any === "function" ? AbortSignal.any([signal, timeout]) : signal;
}

async function request<T>(path: string, init?: RequestInit, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
  // content-type only when there's a JSON body: on a GET it made the browser
  // send an extra CORS preflight request before every new URL.
  const headers = init?.body ? { "content-type": "application/json", ...init?.headers } : init?.headers;
  let res: Response;
  try {
    res = await fetch(`${API_V1}${path}`, {
      ...init,
      credentials: "include",
      headers,
      signal: withTimeout(init?.signal, timeoutMs),
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "TimeoutError") {
      throw new Error("The server took too long to answer. Please try again.");
    }
    throw err;
  }
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new Error(body?.detail ?? `Request to ${path} failed with ${res.status}`);
  }
  return body as T;
}

export const api = {
  createSession: (targetYear?: number, experienceMode: "camera_roll" | "tell_my_story" | "full" = "tell_my_story") =>
    request<SessionResponse>("/sessions", {
      method: "POST",
      body: JSON.stringify({ target_year: targetYear, experience_mode: experienceMode }),
    }),

  getSession: (id: string) => request<SessionResponse>(`/sessions/${id}`),

  patchSession: (id: string, patch: Record<string, unknown>) =>
    request<SessionResponse>(`/sessions/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),

  deleteSession: (id: string) => request(`/sessions/${id}`, { method: "DELETE" }),

  submitAnswer: (input: {
    sessionId: string;
    questionId: string;
    answerType: "text" | "voice" | "choice" | "emoji" | "skip";
    answerValue: Record<string, unknown>;
  }) =>
    request("/answers", {
      method: "POST",
      body: JSON.stringify({
        session_id: input.sessionId,
        question_id: input.questionId,
        answer_type: input.answerType,
        answer_value: input.answerValue,
      }),
    }),

  requestUploadUrl: (input: { sessionId: string; filename: string; mediaType: "image" | "video" | "audio"; category?: string | null }) =>
    request<{ asset_id: string; storage_path: string; upload_url: string; upload_method: "PUT" }>("/media/upload-url", {
      method: "POST",
      body: JSON.stringify({
        session_id: input.sessionId,
        filename: input.filename,
        media_type: input.mediaType,
        category: input.category,
      }),
    }),

  completeUpload: (input: {
    sessionId: string;
    assetId: string;
    storagePath: string;
    mediaType: "image" | "video" | "audio";
    category?: string | null;
    duration?: number | null;
    capturedAtLocal?: string | null;
    dateSource?: "exif_original" | "filename" | "file_modified" | "unknown";
  }) =>
    request<MediaAssetResponse>("/media/complete", {
      method: "POST",
      body: JSON.stringify({
        session_id: input.sessionId,
        asset_id: input.assetId,
        storage_path: input.storagePath,
        media_type: input.mediaType,
        category: input.category,
        duration: input.duration,
        captured_at_local: input.capturedAtLocal,
        date_source: input.dateSource ?? "unknown",
      }),
    }),

  analyzeMedia: (input: { sessionId: string; assetIds: string[]; consent: boolean }) =>
    request("/media/analyze", {
      method: "POST",
      body: JSON.stringify({ session_id: input.sessionId, asset_ids: input.assetIds, consent: input.consent }),
    }),

  listMedia: (sessionId: string) => request<MediaAssetResponse[]>(`/media/${sessionId}`),

  setMediaApproval: (sessionId: string, assetIds: string[], approvalStatus: "approved" | "removed") =>
    request<MediaAssetResponse[]>(`/media/${sessionId}/approval`, {
      method: "PATCH",
      body: JSON.stringify({ asset_ids: assetIds, approval_status: approvalStatus }),
    }),

  setMediaFavorite: (sessionId: string, assetIds: string[], isFavorite: boolean) =>
    request<MediaAssetResponse[]>(`/media/${sessionId}/favorite`, {
      method: "PATCH",
      body: JSON.stringify({ asset_ids: assetIds, is_favorite: isFavorite }),
    }),

  grantConsent: (sessionId: string, consentType: string) =>
    request("/consents", { method: "POST", body: JSON.stringify({ session_id: sessionId, consent_type: consentType }) }),

  computeStatistics: (sessionId: string) =>
    request<StatisticsResponse>(`/statistics/${sessionId}/compute`, { method: "POST" }),

  getStatistics: (sessionId: string) => request<StatisticsResponse>(`/statistics/${sessionId}`),

  generateStoryboard: (sessionId: string) =>
    request<StoryboardResponse>(
      "/storyboards/generate",
      { method: "POST", body: JSON.stringify({ session_id: sessionId }) },
      120_000 // may wait on voice notes being transcribed, then the AI plan
    ),

  requestRender: (sessionId: string) =>
    request<{ id: string; status: string }>("/renders", { method: "POST", body: JSON.stringify({ session_id: sessionId }) }),

  getRenderStatus: (id: string) => request<RenderStatusResponse>(`/renders/${id}`),
  /** How far this browser has got making the movie file (0-1). */
  reportBrowserRenderProgress: (id: string, progress: number) =>
    request<{ ok: boolean }>(`/renders/${id}/browser-progress?progress=${progress.toFixed(3)}`, { method: "POST" }),
  /** Where to send the finished movie file made in this browser (straight to storage). */
  browserMovieUploadUrl: (id: string) =>
    request<{ upload_url: string; method: string; path: string }>(`/renders/${id}/browser-upload-url`, { method: "POST" }),
  /** The movie file has been uploaded to `path`. */
  completeBrowserMovie: (id: string, path: string) =>
    request<{ ok: boolean }>(`/renders/${id}/browser-complete?path=${encodeURIComponent(path)}`, { method: "POST" }, 60_000),
  /** What a render draws (storyboard, media, numbers): the page plays it live while the file renders. */
  getRenderMovie: (id: string, signal?: AbortSignal) =>
    request<RenderMovieResponse>(`/renders/${id}/movie`, { signal }),

  share: (sessionId: string, renderJobId: string) =>
    request<{ public_token: string; share_url_path: string }>("/shares", {
      method: "POST",
      body: JSON.stringify({ session_id: sessionId, render_job_id: renderJobId }),
    }),

  getPublicMovie: (token: string) => request<PublicMovieResponse>(`/public/movie/${token}`),

  musicStatus: () => request<{ provider: "spotify"; enabled: boolean }>("/music/status"),

  searchMusic: (query: string, signal?: AbortSignal) =>
    request<{ provider: "spotify"; tracks: Soundtrack[] }>(`/music/search?q=${encodeURIComponent(query)}`, { signal }),

  listWallNotes: (before?: string | null, limit = 24, signal?: AbortSignal) =>
    request<WallPage>(`/wall?limit=${limit}${before ? `&before=${encodeURIComponent(before)}` : ""}`, { signal }),

  postWallNote: (firstName: string, message: string, sessionId?: string | null) =>
    request<WallNote>("/wall", {
      method: "POST",
      body: JSON.stringify({ first_name: firstName, message, session_id: sessionId ?? null }),
    }),

  deleteWallNote: (id: string) => request<{ deleted: boolean }>(`/wall/${id}`, { method: "DELETE" }),

  reportWallNote: (id: string) => request<{ reported: boolean; hidden: boolean }>(`/wall/${id}/report`, { method: "POST" }),
};
