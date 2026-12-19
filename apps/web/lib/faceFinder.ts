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

/** How close two faces must be to count as the same person (lower = stricter).
 *  0.6 is the model's own recommended cut-off; selfies vs. candid photos often land at 0.45-0.6. */
const MATCH_DISTANCE = 0.6;
/** Faces a little further off than a match are offered as "not sure" if nothing better is found. */
const MAYBE_DISTANCE = 0.75;
const MAX_MAYBES = 12;
/** Photos are shrunk to this many pixels on the long side before looking for faces. */
const SCAN_SIZE = 800;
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

async function decode(file: File): Promise<ImageBitmap | null> {
  try {
    return await createImageBitmap(file);
  } catch {
    // Not openable as it is. iPhone HEIC photos are the usual reason, and they are sometimes named
    // ".jpg", so try the conversion for any photo that can't be opened (it fails fast if it isn't HEIC).
  }
  try {
    const { default: heic2any } = await import("heic2any");
    const out = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.7 });
    return await createImageBitmap(Array.isArray(out) ? out[0] : out);
  } catch {
    return null;
  }
}

async function toCanvas(file: File, maxSide: number): Promise<HTMLCanvasElement | null> {
  try {
    const bitmap = await decode(file);
    if (!bitmap) return null;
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
    .detectAllFaces(canvas, new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.4 }))
    .withFaceLandmarks(true)
    .withFaceDescriptors();
}

/** A slower, more accurate detector (extra 5.6 MB), loaded only when the quick one finds nothing. */
let ssdReady: Promise<void> | null = null;
async function facesInThorough(faceapi: FaceApi, canvas: HTMLCanvasElement) {
  ssdReady ??= faceapi.nets.ssdMobilenetv1.loadFromUri("/face-models");
  await ssdReady;
  return faceapi
    .detectAllFaces(canvas, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.3 }))
    .withFaceLandmarks(true)
    .withFaceDescriptors();
}

function rotated(canvas: HTMLCanvasElement, quarterTurns: 1 | 3): HTMLCanvasElement {
  const out = document.createElement("canvas");
  out.width = canvas.height;
  out.height = canvas.width;
  const ctx = out.getContext("2d");
  if (ctx) {
    ctx.translate(out.width / 2, out.height / 2);
    ctx.rotate((quarterTurns * Math.PI) / 2);
    ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  }
  return out;
}

/**
 * For the reference selfie: look at the photo upright and turned both ways, and keep the
 * face the detector is most sure about (a sideways photo can give a weak, wrong "face" when
 * it is turned the wrong way). If the quick detector finds nothing at all, use the accurate one.
 */
async function facesInSelfie(faceapi: FaceApi, canvas: HTMLCanvasElement) {
  const turns = [canvas, rotated(canvas, 1), rotated(canvas, 3)];
  type Found = Awaited<ReturnType<typeof facesIn>>;
  const best = (lists: Found[]) => lists.flat().sort((a, b) => b.detection.score - a.detection.score);

  const quick: Found[] = [];
  for (const c of turns) quick.push(await facesIn(faceapi, c));
  const fromQuick = best(quick);
  if (fromQuick.length) return [fromQuick[0]];

  const careful: Found[] = [];
  for (const c of turns) careful.push(await facesInThorough(faceapi, c));
  const fromCareful = best(careful);
  return fromCareful.length ? [fromCareful[0]] : [];
}

/** The face in each reference photo (the biggest one, if several). Throws if a photo has none. */
export async function referenceFaces(files: File[]): Promise<Float32Array[]> {
  const faceapi = await loadFaceModels();
  const out: Float32Array[] = [];
  for (const file of files) {
    const canvas = await toCanvas(file, 800);
    if (!canvas) throw new Error(`We couldn't open ${file.name || "that photo"}. Try a JPG or PNG photo.`);
    const faces = await facesInSelfie(faceapi, canvas);
    if (!faces.length) throw new Error(`No face found in ${file.name || "that photo"}. Use a clear, well-lit photo of just you, facing the camera.`);
    const biggest = faces.reduce((a, b) => (b.detection.box.area > a.detection.box.area ? b : a));
    out.push(biggest.descriptor);
  }
  return out;
}

/**
 * A copy of the photo held in memory (resized, as a JPEG). A scan can take minutes, and on phones the
 * browser may stop letting the page read a picked photo after a while, which would make the upload fail
 * later with "could not be read". Copying a matched photo right away avoids that. The date found in the
 * original is kept as the copy's modified time, since re-saving drops the photo's own date.
 */
async function snapshot(file: File, date: string | null): Promise<File> {
  try {
    const canvas = await toCanvas(file, 2400);
    if (!canvas) return file;
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
    if (!blob) return file;
    const when = date ? new Date(date).getTime() : file.lastModified;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
      type: "image/jpeg",
      lastModified: Number.isFinite(when) ? when : file.lastModified,
    });
  } catch {
    return file;
  }
}

export type FaceMatch = { file: File; date: string | null; distance: number };
export type ScanResult = {
  matches: FaceMatch[];
  /** Faces that are close but not close enough: offered to the person to confirm. */
  maybes: FaceMatch[];
  eligible: number;
  scanned: number;
  /** How many scanned photos had any face in them, and the smallest distance seen (for messages). */
  withFaces: number;
  closest: number | null;
};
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
): Promise<ScanResult> {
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
  const near: FaceMatch[] = [];
  let scanned = 0;
  let withFaces = 0;
  let closest: number | null = null;
  for (const item of order) {
    if (opts.signal?.aborted || matches.length >= stopAt) break;
    const canvas = await toCanvas(item.file, SCAN_SIZE);
    if (canvas) {
      const faces = await facesIn(faceapi, canvas);
      let best = Infinity;
      for (const face of faces) for (const ref of refs) best = Math.min(best, faceapi.euclideanDistance(face.descriptor, ref));
      if (faces.length) withFaces++;
      if (best < Infinity) {
        closest = closest === null ? best : Math.min(closest, best);
        console.debug(`[find me] ${item.file.name}: ${faces.length} face(s), closest distance ${best.toFixed(2)}`);
      }
      if (best <= MATCH_DISTANCE) matches.push({ file: await snapshot(item.file, item.date), date: item.date, distance: best });
      else if (best <= MAYBE_DISTANCE && (near.length < MAX_MAYBES * 2 || best < near[near.length - 1].distance)) {
        near.push({ file: await snapshot(item.file, item.date), date: item.date, distance: best });
        near.sort((a, b) => a.distance - b.distance);
        if (near.length > MAX_MAYBES * 2) near.length = MAX_MAYBES * 2;
      }
    }
    scanned++;
    opts.onProgress?.({ phase: "faces", scanned, total: order.length, found: matches.length });
    await tick();
  }
  near.sort((a, b) => a.distance - b.distance);
  return { matches, maybes: near.slice(0, MAX_MAYBES), eligible: dated.length, scanned, withFaces, closest };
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
