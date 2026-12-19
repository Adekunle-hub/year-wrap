"use client";

import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MovieWithSoundtrack } from "@/components/shared/MovieWithSoundtrack";
import { WallInvite } from "@/features/preview/components/WallInvite";
import type { Soundtrack } from "@/lib/types";

type PreviewReadyProps = {
  sessionId: string;
  downloadUrl: string | null;
  shareUrl: string | null;
  copied: boolean;
  onShare: () => void;
  onCopy: () => void;
  soundtrack?: Soundtrack | null;
};

// The file is served by the backend, another origin, where browsers ignore
// <a download> and just play the video. Asking the backend for an attachment
// makes "Save" really save. (Signed cloud-storage links can't take extra
// query parameters, so those are left as they are.)
function saveUrl(url: string): string {
  if (!url.includes("/api/v1/media/file")) return url;
  return `${url}${url.includes("?") ? "&" : "?"}download=1&filename=yearwrapped-movie.mp4`;
}

export function PreviewReady({ sessionId, downloadUrl, shareUrl, copied, onShare, onCopy, soundtrack }: PreviewReadyProps) {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center py-8 text-center sm:py-12">
      <p className="caption-micro mb-3 text-primary">The final cut</p>
      <h1 className="font-display text-balance text-3xl font-semibold tracking-[-0.045em] text-foreground sm:text-4xl">Your movie is ready.</h1>
      <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">A little piece of the year you made. Watch it back, save a copy, or share it when you’re ready.</p>

      {downloadUrl ? (
        <MovieWithSoundtrack src={downloadUrl} soundtrack={soundtrack} ariaLabel="Your finished YearWrapped movie" />
      ) : (
        <Card className="mt-8 w-full max-w-md rounded-[10px] bg-card text-left shadow-sm">
          <CardContent className="p-5">
            <p role="status" className="text-sm font-medium text-foreground">The movie rendered, but no download link was returned.</p>
          </CardContent>
        </Card>
      )}

      <div className="mt-6 flex w-full max-w-md flex-col gap-3 sm:flex-row sm:justify-center">
        {shareUrl ? (
          <Card className="min-w-0 flex-1 rounded-[8px] bg-card shadow-sm">
            <CardContent className="flex items-center gap-2 p-2 pl-4">
              <a href={shareUrl} className="min-w-0 flex-1 truncate rounded-sm text-left text-xs font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Share link: ${shareUrl}`}>
                {shareUrl}
              </a>
              <Button variant="ghost" size="icon" onClick={onCopy} aria-label={copied ? "Share link copied" : "Copy share link"} className="shrink-0 rounded-lg">
                {copied ? <Check aria-hidden="true" className="size-4 text-primary" /> : <Copy aria-hidden="true" className="size-4" />}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Button size="lg" onClick={onShare} className="rounded-[8px] shadow-sm transition-transform duration-200 hover:-translate-y-0.5">
            <Share2 aria-hidden="true" className="size-4" />
            Create a private share link
          </Button>
        )}

        {downloadUrl && (
          <Button asChild variant="outline" size="lg" className="rounded-[8px] bg-card">
            <a href={saveUrl(downloadUrl)} download="yearwrapped-movie.mp4">Save your movie</a>
          </Button>
        )}
      </div>

      <p className="mt-5 text-xs text-muted-foreground">Sharing is optional. You’re in control of the link.</p>

      <WallInvite sessionId={sessionId} />
    </section>
  );
}
