"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { uploadMediaWithRetry } from "@/lib/upload";
import type { ThemeId } from "@/lib/theme";
import { makePreviewThumb } from "@/lib/previewThumb";
import type { MediaAssetResponse } from "@/lib/types";

/** Matches the hero montage size when there are many photos (services/backend app/ai/fallback.py). */
export const MAX_FAVORITES = 10;

const MAX_THUMBS = 60;

export type CameraRollPhase = "upload" | "review" | "finish";
export type LocalFile = {
  key: string;
  name: string;
  previewUrl: string;
  /** queued = waiting for a free upload slot (a few upload at once). */
  status: "queued" | "uploading" | "done" | "error";
  progress: number;
  /** Set once the upload completes, so a removed photo can be dropped server-side too. */
  assetId?: string;
  /** Why the last attempt failed, e.g. "Video is longer than 30s". */
  error?: string;
};

export function useCameraRollFlow(sessionId: string, onFinish: () => void) {
  const previewUrlsRef = useRef(new Set<string>());
  const thumbsMadeRef = useRef(0);
  // The original File per tile (for Retry) and the in-flight upload's abort handle (for Cancel).
  const sourceFilesRef = useRef(new Map<string, File>());
  const uploadsRef = useRef(new Map<string, AbortController>());
  // Photos removed after they finished uploading: never shown in review.
  const discardedAssetIdsRef = useRef(new Set<string>());
  const [phase, setPhase] = useState<CameraRollPhase>("upload");
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [assets, setAssets] = useState<MediaAssetResponse[]>([]);
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [allowAiAnalysis, setAllowAiAnalysis] = useState(false);
  const [name, setName] = useState("");
  const [theme, setTheme] = useState<ThemeId>("cinematic");
  const [busy, setBusy] = useState(false);
  const phaseRef = useRef<CameraRollPhase>("upload");
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const uploadsPending = files.some((file) => file.status === "queued" || file.status === "uploading");
  const uploadTotals = {
    total: files.length,
    done: files.filter((file) => file.status === "done").length,
    failed: files.filter((file) => file.status === "error").length,
    pending: files.filter((file) => file.status === "queued" || file.status === "uploading").length,
  };

  const allUploadsSettled = files.some((file) => file.status === "done") && files.every((file) => file.status === "done" || file.status === "error");

  useEffect(() => {
    const previewUrls = previewUrlsRef.current;
    const uploads = uploadsRef.current;
    return () => {
      uploads.forEach((controller) => controller.abort());
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
      previewUrls.clear();
    };
  }, []);

  // With hundreds of photos, every progress tick used to redraw every tile. Collect the changes and apply
  // them together a couple of times a second, and skip pure progress ticks once the grid isn't on screen.
  const patchesRef = useRef(new Map<string, Partial<LocalFile>>());
  const flushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (flushTimerRef.current) clearTimeout(flushTimerRef.current);
    },
    []
  );
  const updateFile = (key: string, patch: Partial<LocalFile>) => {
    const progressOnly = Object.keys(patch).every((k) => k === "progress");
    if (progressOnly && phaseRef.current !== "upload") return;
    patchesRef.current.set(key, { ...patchesRef.current.get(key), ...patch });
    if (flushTimerRef.current) return;
    flushTimerRef.current = setTimeout(() => {
      flushTimerRef.current = null;
      const batch = patchesRef.current;
      patchesRef.current = new Map();
      setFiles((current) => current.map((entry) => (batch.has(entry.key) ? { ...entry, ...batch.get(entry.key) } : entry)));
    }, 400);
  };

  const startUpload = (key: string, file: File) => {
    const controller = new AbortController();
    uploadsRef.current.set(key, controller);
    const mediaType = file.type.startsWith("video") ? "video" : "image";
    // Upload progress fires dozens of times a second per file, and each update
    // re-renders the whole grid: only update for a new whole percent, at most
    // ~6 times a second.
    let shown = -1;
    let shownAt = 0;
    const onProgress = (progress: number) => {
      const pct = Math.round(progress);
      const now = performance.now();
      if (pct === shown || (pct < 100 && now - shownAt < 150)) return;
      shown = pct;
      shownAt = now;
      updateFile(key, { progress: pct });
    };
    uploadMediaWithRetry(sessionId, file, mediaType, null, onProgress, {
      signal: controller.signal,
      onStart: () => updateFile(key, { status: "uploading" }),
    })
      .then(({ assetId }) => updateFile(key, { status: "done", progress: 100, assetId, error: undefined }))
      .catch((err: unknown) => {
        if (controller.signal.aborted) return; // cancelled: the tile is already gone
        updateFile(key, { status: "error", error: err instanceof Error ? err.message : "Upload failed" });
      })
      .finally(() => {
        if (uploadsRef.current.get(key) === controller) uploadsRef.current.delete(key);
      });
  };

  const retryFile = (key: string) => {
    const file = sourceFilesRef.current.get(key);
    if (!file) return;
    updateFile(key, { status: "queued", progress: 0, error: undefined });
    startUpload(key, file);
  };

  /** Cancels an upload in progress, or removes a failed or finished one. */
  const removeFile = (key: string) => {
    const entry = files.find((f) => f.key === key);
    uploadsRef.current.get(key)?.abort();
    uploadsRef.current.delete(key);
    sourceFilesRef.current.delete(key);
    if (entry) {
      if (entry.previewUrl) {
        URL.revokeObjectURL(entry.previewUrl);
        previewUrlsRef.current.delete(entry.previewUrl);
      }
      if (entry.assetId) {
        discardedAssetIdsRef.current.add(entry.assetId);
        // Best effort: review already hides it; this keeps it out of the movie for good.
        void api.setMediaApproval(sessionId, [entry.assetId], "removed").catch(() => undefined);
      }
    }
    setFiles((current) => current.filter((f) => f.key !== key));
  };

  const selectFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList).map((file) => {
      return {
        file,
        entry: {
          key: `${file.name}-${file.size}-${crypto.randomUUID()}`,
          name: file.name,
          // Filled in with a small thumbnail below (never the full original).
          previewUrl: "",
          status: "queued" as const,
          progress: 0,
        },
      };
    });

    setFiles((current) => [...current, ...incoming.map(({ entry }) => entry)]);

    incoming.forEach(({ file, entry }) => {
      sourceFilesRef.current.set(entry.key, file);
      startUpload(entry.key, file);
      // A tile preview costs memory: only the first few dozen get one, the rest show a plain tile.
      if (thumbsMadeRef.current >= MAX_THUMBS) return;
      thumbsMadeRef.current += 1;
      void makePreviewThumb(file).then((url) => {
        if (!url) return;
        if (!sourceFilesRef.current.has(entry.key)) {
          URL.revokeObjectURL(url); // removed while the thumbnail was being made
          return;
        }
        previewUrlsRef.current.add(url);
        updateFile(entry.key, { previewUrl: url });
      });
    });
  };

  const goToReview = async () => {
    setBusy(true);
    try {
      const listed = await api.listMedia(sessionId);
      const shown = listed.filter((asset) => !discardedAssetIdsRef.current.has(asset.id));
      setAssets(shown);
      setFavoriteIds(new Set(shown.filter((asset) => asset.is_favorite).map((asset) => asset.id)));
      setPhase("review");
    } catch {
      toast.error("We couldn't load your uploads. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  // Uploads keep going after the person moves on to review: show each photo as it becomes ready.
  useEffect(() => {
    if (phase !== "review") return;
    let stopped = false;
    const refresh = async () => {
      try {
        const listed = await api.listMedia(sessionId);
        if (stopped) return;
        setAssets(listed.filter((asset) => !discardedAssetIdsRef.current.has(asset.id)));
      } catch {
        // Try again on the next tick.
      }
    };
    const timer = uploadsPending ? setInterval(() => void refresh(), 2500) : null;
    if (!uploadsPending) void refresh(); // one last look once everything has finished
    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
    };
  }, [phase, uploadsPending, sessionId]);

  /** Star or unstar. Capped: the movie features at most MAX_FAVORITES photos one at a time. */
  const toggleFavorite = useCallback((assetId: string) => {
    setFavoriteIds((current) => {
      const next = new Set(current);
      if (next.has(assetId)) next.delete(assetId);
      else if (next.size < MAX_FAVORITES) next.add(assetId);
      else {
        toast.message(`You can star up to ${MAX_FAVORITES} favourites. Unstar one to swap it.`);
        return current;
      }
      return next;
    });
  }, []);

  const toggleRemoved = useCallback((assetId: string) => {
    setRemovedIds((current) => {
      const next = new Set(current);
      if (next.has(assetId)) next.delete(assetId);
      else next.add(assetId);
      return next;
    });
  }, []);

  const backToUpload = () => setPhase("upload");

  const confirmReview = async () => {
    setBusy(true);
    try {
      // Take a fresh list: photos may have finished uploading since the last refresh.
      const current = (await api.listMedia(sessionId)).filter((asset) => !discardedAssetIdsRef.current.has(asset.id));
      setAssets(current);
      const keptIds = current.map((asset) => asset.id).filter((assetId) => !removedIds.has(assetId));
      const removed = Array.from(removedIds);
      const starred = keptIds.filter((assetId) => favoriteIds.has(assetId));
      const starredSet = new Set(starred);
      const unstarred = current.filter((asset) => asset.is_favorite && !starredSet.has(asset.id)).map((asset) => asset.id);
      // All at once instead of one after another (each was a full round trip).
      await Promise.all([
        keptIds.length > 0 ? api.setMediaApproval(sessionId, keptIds, "approved") : null,
        removed.length > 0 ? api.setMediaApproval(sessionId, removed, "removed") : null,
        starred.length > 0 ? api.setMediaFavorite(sessionId, starred, true) : null,
        unstarred.length > 0 ? api.setMediaFavorite(sessionId, unstarred, false) : null,
        allowAiAnalysis && keptIds.length > 0 ? api.grantConsent(sessionId, "ai_media_analysis") : null,
      ]);
      if (allowAiAnalysis && keptIds.length > 0) {
        // Suggestions only: don't make the person wait for them.
        void api.analyzeMedia({ sessionId, assetIds: keptIds.slice(0, 40), consent: true }).catch(() => undefined);
      }
      setPhase("finish");
    } catch {
      toast.error("We couldn't save your review. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const finish = async () => {
    setBusy(true);
    try {
      await api.patchSession(sessionId, { first_name: name.trim() || undefined, selected_theme: theme });
      onFinish();
    } catch {
      toast.error("We couldn't save your movie settings. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return {
    phase,
    files,
    assets,
    removedIds,
    favoriteIds,
    allowAiAnalysis,
    name,
    theme,
    busy,
    allUploadsSettled,
    uploadsPending,
    uploadTotals,
    selectFiles,
    retryFile,
    removeFile,
    goToReview,
    toggleRemoved,
    toggleFavorite,
    backToUpload,
    confirmReview,
    finish,
    setAllowAiAnalysis,
    setName,
    setTheme,
  };
}
