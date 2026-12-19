"use client";

import { Camera, FolderOpen, ImagePlus, Loader2, ScanFace, Shuffle, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { findPerson, isImageFile, pickSpread, referenceFaces, type FaceMatch, type ScanProgress } from "@/lib/faceFinder";

const COUNT = 30;
const YEAR = new Date().getFullYear();

/** True on a mouse-and-keyboard device (so a "choose a folder" button makes sense). */
const finePointer = "(pointer: fine)";
function subscribePointer(onChange: () => void) {
  const query = window.matchMedia(finePointer);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

type Phase = "closed" | "setup" | "working" | "review";

/**
 * "Find me in my photos": the person adds a selfie and picks lots of photos (or a
 * folder). The browser finds the ones they are in, from 1 January this year, and
 * offers up to 30 of them at random. Only the ones they keep are handed to onUse.
 */
export function FindMePanel({ onUse }: { onUse: (files: File[]) => void }) {
  const selfieId = useId();
  const photosId = useId();
  const folderId = useId();
  const [phase, setPhase] = useState<Phase>("closed");
  const [selfies, setSelfies] = useState<File[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pool, setPool] = useState<FaceMatch[]>([]);
  const [chosen, setChosen] = useState<FaceMatch[]>([]);
  const [uncertain, setUncertain] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const desktop = useSyncExternalStore(subscribePointer, () => window.matchMedia(finePointer).matches, () => false);

  useEffect(() => () => abortRef.current?.abort(), []);

  const selfieUrls = useMemo(() => selfies.map((f) => URL.createObjectURL(f)), [selfies]);
  useEffect(() => () => selfieUrls.forEach((u) => URL.revokeObjectURL(u)), [selfieUrls]);
  const chosenUrls = useMemo(() => chosen.map((m) => URL.createObjectURL(m.file)), [chosen]);
  useEffect(() => () => chosenUrls.forEach((u) => URL.revokeObjectURL(u)), [chosenUrls]);

  const imageCount = photos.length;

  async function start() {
    setError(null);
    setPhase("working");
    setProgress(null);
    const abort = new AbortController();
    abortRef.current = abort;
    try {
      setMessage("Getting ready. The first time this downloads a small face model (about 7 MB).");
      const refs = await referenceFaces(selfies);
      if (abort.signal.aborted) return setPhase("setup");
      setMessage("Looking for you…");
      const { matches, maybes, eligible, scanned, withFaces } = await findPerson(photos, refs, {
        since: `${YEAR}-01-01`,
        signal: abort.signal,
        onProgress: setProgress,
      });
      if (abort.signal.aborted) return setPhase("setup");
      if (!matches.length && maybes.length) {
        // Nothing clearly matched, but a few faces were close: let the person confirm.
        setUncertain(true);
        setPool(maybes);
        setChosen(maybes);
        return setPhase("review");
      }
      if (!matches.length) {
        setError(
          eligible === 0
            ? `None of these photos are from ${YEAR}. Pick photos taken this year.`
            : withFaces === 0
            ? `We checked ${scanned.toLocaleString()} photos and couldn't find a face in any of them. The faces may be too small, or the photos may be in a format this browser can't open. Try photos where you are closer to the camera.`
            : `We found faces in ${withFaces.toLocaleString()} of ${scanned.toLocaleString()} photos, but none looked like your selfie. Try a clearer, front-facing selfie in good light, or add a second one.`
        );
        return setPhase("setup");
      }
      setUncertain(false);
      setPool(matches);
      setChosen(pickSpread(matches, COUNT));
      setPhase("review");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong while looking for your photos.");
      setPhase("setup");
    }
  }

  function reshuffle() {
    setChosen(pickSpread(pool, COUNT));
  }
  function useThese() {
    onUse(chosen.map((m) => m.file));
    setPhase("closed");
    setSelfies([]);
    setPhotos([]);
    setPool([]);
    setChosen([]);
  }

  if (phase === "closed") {
    return (
      <div className="mt-6 flex flex-col items-start gap-4 rounded-[10px] border border-border bg-secondary p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-4">
          <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-[6px] bg-primary text-primary-foreground">
            <ScanFace className="size-5" strokeWidth={1.6} />
          </span>
          <div>
            <h2 className="text-base font-semibold tracking-tight">Not sure which photos to pick?</h2>
            <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
              Add a selfie and a pile of photos. We find the ones you are in from this year and pick 30 for you. It all happens on your device.
            </p>
          </div>
        </div>
        <Button variant="primary" onClick={() => setPhase("setup")} className="w-full shrink-0 sm:w-auto">
          Find me in my photos
        </Button>
      </div>
    );
  }

  return (
    <section aria-labelledby="findme-title" className="mt-6 rounded-[10px] border border-border bg-card p-5 sm:p-7">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 id="findme-title" className="text-xl font-normal tracking-[-0.02em]">Find me in my photos</h2>
          <p className="mt-1 text-sm text-muted-foreground">Photos from {YEAR}, picked at random. Your photos stay on this device while we look.</p>
        </div>
        {phase !== "working" && (
          <button type="button" aria-label="Close" onClick={() => setPhase("closed")} className="rounded-sm p-1 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <X className="size-5" />
          </button>
        )}
      </div>

      {phase === "setup" && (
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em]">1. Your face</p>
            <p className="mb-3 text-sm text-muted-foreground">One to three clear photos of just you, facing the camera.</p>
            <div className="flex flex-wrap items-center gap-2">
              {selfieUrls.map((url, i) => (
                <span key={url} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt="" className="size-16 rounded-[4px] object-cover" />
                  <button type="button" aria-label="Remove this photo" onClick={() => setSelfies((s) => s.filter((_, j) => j !== i))} className="absolute -right-1.5 -top-1.5 rounded-full bg-primary p-0.5 text-primary-foreground">
                    <X className="size-3" />
                  </button>
                </span>
              ))}
              {selfies.length < 3 && (
                <label htmlFor={selfieId} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[3px] border border-border px-4 text-[12px] font-bold uppercase tracking-[0.06em] transition-colors hover:bg-secondary">
                  <Camera aria-hidden="true" className="size-4" /> {selfies.length ? "Add another" : "Add a selfie"}
                </label>
              )}
            </div>
            <input
              id={selfieId}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => {
                const f = Array.from(e.currentTarget.files ?? []).filter(isImageFile);
                setSelfies((s) => [...s, ...f].slice(0, 3));
                e.currentTarget.value = "";
              }}
            />
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.08em]">2. Your photos</p>
            <p className="mb-3 text-sm text-muted-foreground">
              {desktop ? "Choose your photos folder, or select lots of photos." : "Open your gallery and tap Select all, or pick as many as you like."}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor={photosId} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[3px] border border-border px-4 text-[12px] font-bold uppercase tracking-[0.06em] transition-colors hover:bg-secondary">
                <ImagePlus aria-hidden="true" className="size-4" /> Choose photos
              </label>
              {desktop && (
                <label htmlFor={folderId} className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[3px] border border-border px-4 text-[12px] font-bold uppercase tracking-[0.06em] transition-colors hover:bg-secondary">
                  <FolderOpen aria-hidden="true" className="size-4" /> Choose a folder
                </label>
              )}
            </div>
            <input
              id={photosId}
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => {
                const added = Array.from(e.currentTarget.files ?? []).filter(isImageFile);
                setPhotos((p) => [...p, ...added]);
                e.currentTarget.value = "";
              }}
            />
            <input
              id={folderId}
              type="file"
              multiple
              className="sr-only"
              {...({ webkitdirectory: "" } as object)}
              onChange={(e) => {
                const added = Array.from(e.currentTarget.files ?? []).filter(isImageFile);
                setPhotos((p) => [...p, ...added]);
                e.currentTarget.value = "";
              }}
            />
            {imageCount > 0 && (
              <p className="mt-3 text-sm">
                <span className="font-semibold tabular-nums">{imageCount.toLocaleString()}</span> {imageCount === 1 ? "photo" : "photos"} ready.{" "}
                <button type="button" onClick={() => setPhotos([])} className="underline underline-offset-4">Clear</button>
              </p>
            )}
          </div>

          {error && <p role="alert" className="text-sm font-medium text-destructive md:col-span-2">{error}</p>}
          <div className="md:col-span-2">
            <Button variant="primary" size="lg" disabled={!selfies.length || !photos.length} onClick={start} className="w-full sm:w-auto">
              Find my photos
            </Button>
          </div>
        </div>
      )}

      {phase === "working" && (
        <div role="status" aria-live="polite" className="py-4">
          <p className="flex items-center gap-3 text-sm">
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            {progress?.phase === "dates"
              ? `Checking dates… ${progress.scanned.toLocaleString()} of ${progress.total.toLocaleString()}`
              : progress?.phase === "faces"
              ? `Looking for you… ${progress.scanned.toLocaleString()} of ${progress.total.toLocaleString()} checked, ${progress.found} found`
              : message}
          </p>
          {progress?.phase === "faces" && (
            <progress max={progress.total || 1} value={progress.scanned} aria-label="Looking for your photos" className="movie-progress mt-3 h-1.5 w-full" />
          )}
          <p className="mt-3 text-xs text-muted-foreground">Keep this tab open. A big gallery can take a few minutes.</p>
          <Button variant="outline" size="sm" onClick={() => abortRef.current?.abort()} className="mt-4">Cancel</Button>
        </div>
      )}

      {phase === "review" && (
        <div>
          {uncertain && (
            <p className="mb-3 rounded-[4px] bg-secondary px-3 py-2 text-sm">
              We&apos;re not sure about these. They&apos;re the closest looks to your selfie. Remove any that aren&apos;t you.
            </p>
          )}
          <p className="mb-3 text-sm">
            {uncertain ? (
              <>These {pool.length === 1 ? "is the 1 photo that looks" : <><span className="font-semibold tabular-nums">{pool.length}</span> photos look</>} closest to your selfie.</>
            ) : (
              <>
                Found <span className="font-semibold tabular-nums">{pool.length}</span> {pool.length === 1 ? "photo" : "photos"} with you in {pool.length === 1 ? "it" : "them"}.{" "}
                Here {chosen.length === 1 ? "is" : "are"} <span className="font-semibold tabular-nums">{chosen.length}</span> for your film. Remove any that aren&apos;t you.
              </>
            )}
          </p>
          {pool.length < 8 && <p className="mb-3 text-sm text-muted-foreground">That&apos;s not many. Adding more photos or a clearer selfie will find more.</p>}
          <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-8">
            {chosen.map((m, i) => (
              <li key={`${m.file.name}-${m.file.size}-${i}`} className="relative aspect-square overflow-hidden rounded-[4px] bg-secondary">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={chosenUrls[i]} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  aria-label="Remove this photo"
                  onClick={() => setChosen((c) => c.filter((_, j) => j !== i))}
                  className="absolute right-1 top-1 rounded-full bg-black/70 p-1 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <X className="size-3" />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button variant="primary" size="lg" disabled={!chosen.length} onClick={useThese}>
              Use {chosen.length === 1 ? "this photo" : `these ${chosen.length} photos`}
            </Button>
            <Button variant="outline" size="lg" onClick={reshuffle} disabled={pool.length <= 1}>
              <Shuffle aria-hidden="true" className="size-4" /> Pick different ones
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setPhase("setup")}>Start over</Button>
          </div>
        </div>
      )}
    </section>
  );
}
