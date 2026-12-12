"use client";

import { api } from "./api-client";

const MAX_PHOTO_MB = 15;
const MAX_VIDEO_MB = 50;
const MAX_VIDEO_SEC = 15;
const MAX_VOICE_SEC = 30;
// The movie is 720x1280, and photos get at most a ~1.3x zoom, so 1920px on the
// long side is already more detail than the render uses. Sending phone
// originals (12MP, 3-8MB each) made 40-photo uploads crawl.
const PHOTO_MAX_SIDE_PX = 1920;
const PHOTO_TARGET_MB = 1.2;
const PHOTO_SKIP_BELOW_BYTES = 600 * 1024;
// Uploads in flight at once (compress + send + finish). Compressing 40 photos
// at the same moment freezes phones and starves every progress bar.
const MAX_PARALLEL_UPLOADS = 3;

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000";

export interface UploadResult {
  assetId: string;
  storagePath: string;
}

async function convertHeicIfNeeded(file: File): Promise<File> {
  const isHeic = /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
  if (!isHeic) return file;
  const heic2any = (await import("heic2any")).default;
  const converted = (await heic2any({ blob: file, toType: "image/jpeg", quality: 0.85 })) as Blob;
  return new File([converted], file.name.replace(/\.(heic|heif)$/i, ".jpg"), { type: "image/jpeg" });
}

// The compressor's web worker loads this copy of the library from our own
// site (its default is a CDN; if that's blocked, compression silently falls
// back to the main thread and the page freezes during uploads).
const COMPRESSOR_WORKER_URL = "/vendor/browser-image-compression-2.0.2.js";

async function compressPhoto(file: File): Promise<File> {
  if (file.size <= PHOTO_SKIP_BELOW_BYTES) return file;
  // Loaded on the first upload, not with every page.
  const imageCompression = (await import("browser-image-compression")).default;
  return imageCompression(file, {
    maxSizeMB: PHOTO_TARGET_MB,
    maxWidthOrHeight: PHOTO_MAX_SIDE_PX,
    initialQuality: 0.85,
    useWebWorker: true,
    libURL: new URL(COMPRESSOR_WORKER_URL, window.location.origin).href,
    preserveExif: false, // capture date is read separately and stored explicitly with date_source "exif_original"
  });
}

async function extractCaptureDate(file: File): Promise<string | null> {
  try {
    const exifr = (await import("exifr")).default;
    const data = await exifr.parse(file, ["DateTimeOriginal", "CreateDate"]);
    const date: Date | undefined = data?.DateTimeOriginal ?? data?.CreateDate;
    return date ? date.toISOString() : null;
  } catch {
    return null;
  }
}

function getVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(video.src);
      resolve(video.duration);
    };
    video.onerror = () => resolve(0);
    video.src = URL.createObjectURL(file);
  });
}

/** A file the server can't accept (too big, too long): retrying won't help. */
class UploadRejected extends Error {}

interface PreparedMedia {
  file: File;
  capturedAtLocal: string | null;
  duration: number | null;
}

/** An uploaded song/recitation for the movie (category "soundtrack"): long files are fine. */
export const MAX_SOUNDTRACK_MB = 200;

async function prepareMedia(
  file: File,
  mediaType: "image" | "video" | "audio",
  signal?: AbortSignal,
  category?: string | null
): Promise<PreparedMedia> {
  signal?.throwIfAborted();
  let processedFile = file;
  let capturedAtLocal: string | null = null;
  let duration: number | null = null;

  if (mediaType === "image") {
    // Read the date from the original: HEIC conversion drops EXIF.
    capturedAtLocal = await extractCaptureDate(file);
    processedFile = await convertHeicIfNeeded(file);
    processedFile = await compressPhoto(processedFile);
    signal?.throwIfAborted();
    if (processedFile.size > MAX_PHOTO_MB * 1024 * 1024) {
      throw new UploadRejected(`Photo is larger than ${MAX_PHOTO_MB}MB even after compression`);
    }
  } else if (mediaType === "video") {
    if (file.size > MAX_VIDEO_MB * 1024 * 1024) throw new UploadRejected(`Video is larger than ${MAX_VIDEO_MB}MB`);
    duration = await getVideoDuration(file);
    if (duration > MAX_VIDEO_SEC + 1) {
      throw new UploadRejected(`Video is longer than ${MAX_VIDEO_SEC}s — trim it first`);
    }
  } else if (category === "soundtrack") {
    if (file.size > MAX_SOUNDTRACK_MB * 1024 * 1024) throw new UploadRejected(`Audio file is larger than ${MAX_SOUNDTRACK_MB}MB`);
    duration = await getVideoDuration(file).catch(() => null);
  } else {
    duration = await getVideoDuration(file);
    if (duration > MAX_VOICE_SEC + 1) {
      throw new UploadRejected(`Voice note is longer than ${MAX_VOICE_SEC}s`);
    }
  }
  return { file: processedFile, capturedAtLocal, duration };
}

async function sendMedia(
  sessionId: string,
  { file: processedFile, capturedAtLocal, duration }: PreparedMedia,
  mediaType: "image" | "video" | "audio",
  category: string | null,
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<UploadResult> {
  signal?.throwIfAborted();
  const { asset_id, storage_path, upload_url } = await api.requestUploadUrl({
    sessionId,
    filename: processedFile.name || `${mediaType}-${Date.now()}`,
    mediaType,
    category,
  });

  // upload_url is a backend-relative path (e.g. "/api/v1/media/local-upload?path=...")
  // for the local storage backend — the only path exercised in this build.
  // A real S3/Supabase Storage deployment returns an absolute presigned URL,
  // which the same PUT below handles unchanged.
  const absoluteUploadUrl = upload_url.startsWith("http") ? upload_url : `${API_BASE_URL}${upload_url}`;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", absoluteUploadUrl);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status < 300 ? resolve() : reject(new Error(`Upload failed: ${xhr.status}`)));
    xhr.onerror = () => reject(new Error("Upload failed"));
    xhr.onabort = () => reject(new DOMException("Upload cancelled", "AbortError"));
    if (signal) {
      if (signal.aborted) return reject(new DOMException("Upload cancelled", "AbortError"));
      signal.addEventListener("abort", () => xhr.abort(), { once: true });
    }
    xhr.send(processedFile);
  });
  signal?.throwIfAborted();

  await api.completeUpload({
    sessionId,
    assetId: asset_id,
    storagePath: storage_path,
    mediaType,
    category,
    duration,
    capturedAtLocal,
  });

  return { assetId: asset_id, storagePath: storage_path };
}

/**
 * Client-side compress/convert/extract pipeline, then upload to
 * services/backend (see lib/api-client.ts — not a Next.js API route).
 * Enforces the PRD media limits (photo/video size, video and voice length).
 */
export async function uploadMedia(
  sessionId: string,
  file: File,
  mediaType: "image" | "video" | "audio",
  category: string | null,
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<UploadResult> {
  return sendMedia(sessionId, await prepareMedia(file, mediaType, signal, category), mediaType, category, onProgress, signal);
}

let activeUploads = 0;
const waitingUploads: Array<() => void> = [];

/** Waits for a free upload slot; returns the function that frees it. */
function acquireUploadSlot(signal?: AbortSignal): Promise<() => void> {
  return new Promise((resolve, reject) => {
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      activeUploads--;
      waitingUploads.shift()?.();
    };
    const start = () => {
      signal?.removeEventListener("abort", onAbort);
      activeUploads++;
      resolve(release);
    };
    const onAbort = () => {
      const i = waitingUploads.indexOf(start);
      if (i >= 0) waitingUploads.splice(i, 1);
      reject(new DOMException("Upload cancelled", "AbortError"));
    };
    if (signal?.aborted) return onAbort();
    if (activeUploads < MAX_PARALLEL_UPLOADS) return start();
    waitingUploads.push(start);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export interface UploadOptions {
  /** Cancels the upload, whether it is still waiting for a slot or already sending. */
  signal?: AbortSignal;
  /** Called when the upload leaves the queue and actually starts. */
  onStart?: () => void;
}

/**
 * Queues the upload behind at most MAX_PARALLEL_UPLOADS others, then retries a
 * failed attempt up to twice with a short backoff, surfacing the final error otherwise.
 */
export async function uploadMediaWithRetry(
  sessionId: string,
  file: File,
  mediaType: "image" | "video" | "audio",
  category: string | null,
  onProgress?: (pct: number) => void,
  { signal, onStart }: UploadOptions = {}
): Promise<UploadResult> {
  const release = await acquireUploadSlot(signal);
  try {
    onStart?.();
    // Compress/convert once; only the network part is retried. A file the
    // server can't accept fails at once instead of three times.
    const prepared = await prepareMedia(file, mediaType, signal, category);
    let lastError: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await sendMedia(sessionId, prepared, mediaType, category, onProgress, signal);
      } catch (err) {
        if (signal?.aborted) throw err; // cancelled by the person: don't retry
        lastError = err;
        if (attempt < 2) await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
    throw lastError;
  } finally {
    release();
  }
}

const voiceUploads = new WeakMap<Blob, Promise<UploadResult>>();

/**
 * Uploads a recorded voice note once per recording. Chapters call it as soon
 * as recording stops (so it's done by the time the person presses Continue)
 * and again on Continue, which then just waits for the same upload.
 */
export function uploadVoiceNote(sessionId: string, blob: Blob, filename: string, category: string): Promise<UploadResult> {
  let upload = voiceUploads.get(blob);
  if (!upload) {
    upload = uploadMediaWithRetry(sessionId, new File([blob], filename, { type: blob.type || "audio/webm" }), "audio", category);
    voiceUploads.set(blob, upload);
    upload.catch(() => voiceUploads.delete(blob)); // a failed upload is tried again on Continue
  }
  return upload;
}
