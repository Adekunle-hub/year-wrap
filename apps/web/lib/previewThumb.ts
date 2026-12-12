"use client";

/**
 * Small preview thumbnails for picked files. Showing the original file in an
 * <img> decodes it at full size (a 12MP photo is ~48MB of memory), so a grid
 * of 40 photos stutters and can crash mobile Safari; a ~320px JPEG is a few
 * KB. Videos get their first frame. Returns null when the browser can't read
 * the file (e.g. HEIC outside Safari): the tile shows a placeholder instead.
 */
const SIZE = 320;
const MAX_PARALLEL = 2;
let running = 0;
const waiting: (() => void)[] = [];

async function slot<T>(work: () => Promise<T>): Promise<T> {
  if (running >= MAX_PARALLEL) await new Promise<void>((resolve) => waiting.push(resolve));
  running += 1;
  try {
    return await work();
  } finally {
    running -= 1;
    waiting.shift()?.();
  }
}

function canvasToUrl(source: CanvasImageSource, width: number, height: number): Promise<string | null> {
  const scale = Math.min(1, SIZE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  canvas.getContext("2d")?.drawImage(source, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve) =>
    canvas.toBlob((blob) => resolve(blob ? URL.createObjectURL(blob) : null), "image/jpeg", 0.8)
  );
}

async function imageThumb(file: File): Promise<string | null> {
  // Decodes and downsizes in one step (off the main thread in Chrome).
  const bitmap = await createImageBitmap(file, { resizeWidth: SIZE, resizeQuality: "medium" }).catch(() => null);
  if (!bitmap) return null;
  try {
    return await canvasToUrl(bitmap, bitmap.width, bitmap.height);
  } finally {
    bitmap.close();
  }
}

function videoThumb(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");
    const done = (result: string | null) => {
      clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(url);
      resolve(result);
    };
    const timer = setTimeout(() => done(null), 8000);
    video.muted = true;
    video.playsInline = true;
    video.preload = "metadata";
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(0.1, (video.duration || 1) / 2);
    };
    video.onseeked = () => void canvasToUrl(video, video.videoWidth, video.videoHeight).then(done, () => done(null));
    video.onerror = () => done(null);
    video.src = url;
  });
}

export function makePreviewThumb(file: File): Promise<string | null> {
  return slot(() => (file.type.startsWith("video") ? videoThumb(file) : imageThumb(file))).catch(() => null);
}
