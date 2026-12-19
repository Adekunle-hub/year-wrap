"use client";

import type { Soundtrack } from "@/lib/types";
import { SpotifySoundtrackBox, useSpotifySoundtrack } from "./SpotifySoundtrack";

/*
 * The finished movie file, with the chosen Spotify song playing beside it in
 * Spotify's own player (see SpotifySoundtrack.tsx: the file itself has no
 * Spotify audio). A soundtrack the person uploaded themselves is already
 * mixed into the file: nothing plays beside it.
 */
export function MovieWithSoundtrack({
  src,
  soundtrack,
  ariaLabel,
  maxWidthClass = "max-w-[290px]",
}: {
  src: string;
  soundtrack?: Soundtrack | null;
  ariaLabel: string;
  maxWidthClass?: string;
}) {
  const spotify = useSpotifySoundtrack(soundtrack);

  return (
    <div className={`mt-8 flex w-full flex-col items-center ${maxWidthClass}`}>
      <div className="w-full overflow-hidden rounded-[28px] border border-border bg-[#17231e] p-2 shadow-[0_20px_60px_rgba(29,41,35,0.18)] sm:p-3">
        <video
          controls
          playsInline
          preload="metadata"
          src={`${src}${src.includes("#") ? "" : "#t=0.001"}`}
          onPlay={spotify.onPlay}
          onPause={spotify.onPause}
          onEnded={spotify.onEnded}
          className="aspect-[9/16] w-full rounded-[20px] bg-black"
          aria-label={ariaLabel}
        />
      </div>
      <SpotifySoundtrackBox player={spotify} />
    </div>
  );
}
