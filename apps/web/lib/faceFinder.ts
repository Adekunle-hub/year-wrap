/**
 * "Find me in my photos": picks out the photos a given person is in, entirely
 * in the browser. Nothing here is uploaded: the face model runs on the device
 * and only the photos the person keeps are sent later.
 *
 * How it works: a small model turns each face into a list of 128 numbers.
 * The same person gives very similar lists, so a photo counts as a match when
 * one of its faces is close enough to a reference face (the person's selfie).
 */
import { extractCaptureDate } from "@/lib/upload";

type FaceApi = typeof import("@vladmandic/face-api");

/** How close two faces must be to count as the same person (lower = stricter). */
const MATCH_DISTANCE = 0.5;
/** Photos are shrunk to this many pixels on the long side before looking for faces. */
const SCAN_SIZE = 640;
/** Stop looking once this many photos with the person are found: it bounds the wait. */
const DEFAULT_STOP_AT = 120;

let apiPromise: Promise<FaceApi> | null = null;

/** Loads the face model once (about 7 MB, cached by the browser afterwards). */
export function loadFaceModels(): Promise<FaceApi> {
  if (!apiPromise) {
    apiPromise = (async () => {
      const faceapi = await import("@vladmandic/face-api");
      // The bundled TensorFlow's types are partial: describe the two calls used here.
      const tf = faceapi.tf as unknown as { setBackend(name: string): Promise<boolean>; ready(): Promise<void> };
      try {
        await tf.setBackend("webgl");
      } catch {
        await tf.setBackend("cpu");
      }
      await tf.ready();
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri("/face-models"),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri("/face-models"),
        faceapi.nets.faceRecognitionNet.loadFromUri("/face-models"),
      ]);
      return faceapi;
    })();
    apiPromise.catch(() => {
      apiPromise = null;
    });
  }
  return apiPromise;
}

export const isImageFile = (file: File) =>
  (file.type.startsWith("image/") && file.type !== "image/gif") || /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name);

async function toCanvas(file: File, maxSide: number): Promise<HTMLCanvasElement | null> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return canvas;
  } catch {
    return null; // a format this browser can't open (some HEIC files): skip it
  }
}

async function facesIn(faceapi: FaceApi, canvas: HTMLCanvasElement) {
  return faceapi
    .detectAllFaces(canvas, new faceapi.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.5 }))
    .withFaceLandmarks(true)
    .withFaceDescriptors();
}

/** The face in each reference photo (the biggest one, if several). Throws if a photo has none. */
export async function referenceFaces(files: File[]): Promise<Float32Array[]> {
  const faceapi = await loadFaceModels();
  const out: Float32Array[] = [];
  for (const file of files) {
    const canvas = await toCanvas(file, 800);
    const faces = canvas ? await facesIn(faceapi, canvas) : [];
    if (!faces.length) throw new Error(`No face found in ${file.name || "that photo"}. Use a clear, well-lit photo of just you.`);
    const biggest = faces.reduce((a, b) => (b.detection.box.area > a.detection.box.area ? b : a));
    out.push(biggest.descriptor);
  }
  return out;
}

export type FaceMatch = { file: File; date: string | null; distance: number };
export type ScanProgress = { phase: "dates" | "faces"; scanned: number; total: number; found: number };

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

function shuffled<T>(items: T[]): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Looks through `files` for photos from `since` onwards that contain a face close
 * to one of `refs`. Photos are checked in random order and the scan stops once
 * `stopAt` matches are found.
 */
export async function findPerson(
  files: File[],
  refs: Float32Array[],
  opts: { since: string; stopAt?: number; onProgress?: (p: ScanProgress) => void; signal?: AbortSignal }
): Promise<{ matches: FaceMatch[]; eligible: number; scanned: number }> {
  const faceapi = await loadFaceModels();
  const stopAt = opts.stopAt ?? DEFAULT_STOP_AT;
  const images = files.filter(isImageFile);

  // 1. Read each photo's date and keep those from `since` on (a photo with no date is kept).
  const dated: { file: File; date: string | null }[] = [];
  for (let i = 0; i < images.length; i++) {
    if (opts.signal?.aborted) break;
    const { capturedAtLocal } = await extractCaptureDate(images[i], true);
    if (!capturedAtLocal || capturedAtLocal >= opts.since) dated.push({ file: images[i], date: capturedAtLocal });
    if (i % 25 === 0) {
      opts.onProgress?.({ phase: "dates", scanned: i, total: images.length, found: 0 });
      await tick();
    }
  }

  // 2. Look for the person, in random order so the result isn't all one week.
  const order = shuffled(dated);
  const matches: FaceMatch[] = [];
  let scanned = 0;
  for (const item of order) {
    if (opts.signal?.aborted || matches.length >= stopAt) break;
    const canvas = await toCanvas(item.file, SCAN_SIZE);
    if (canvas) {
      const faces = await facesIn(faceapi, canvas);
      let best = Infinity;
      for (const face of faces) for (const ref of refs) best = Math.min(best, faceapi.euclideanDistance(face.descriptor, ref));
      if (best <= MATCH_DISTANCE) matches.push({ file: item.file, date: item.date, distance: best });
    }
    scanned++;
    opts.onProgress?.({ phase: "faces", scanned, total: order.length, found: matches.length });
    await tick();
  }
  return { matches, eligible: dated.length, scanned };
}

/** Picks up to `count` photos at random, spread across the months so one busy month doesn't take over. */
export function pickSpread(matches: FaceMatch[], count = 30): FaceMatch[] {
  const byMonth = new Map<string, FaceMatch[]>();
  for (const m of shuffled(matches)) {
    const key = m.date ? m.date.slice(0, 7) : "none";
    byMonth.set(key, [...(byMonth.get(key) ?? []), m]);
  }
  const queues = shuffled([...byMonth.values()]);
  const picked: FaceMatch[] = [];
  while (picked.length < count && queues.some((q) => q.length)) {
    for (const q of queues) {
      const next = q.pop();
      if (next && picked.length < count) picked.push(next);
    }
  }
  return picked;
}
