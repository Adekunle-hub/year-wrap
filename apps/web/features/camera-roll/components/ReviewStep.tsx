"use client";

import { Check, Loader2, Sparkles, Star, X } from "lucide-react";
import { memo } from "react";
import { FlowShell } from "@/components/layout/FlowShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { CameraRollProgress } from "@/features/camera-roll/components/CameraRollProgress";
import { MAX_FAVORITES } from "@/features/camera-roll/hooks/useCameraRollFlow";
import { mediaFileUrl } from "@/lib/api-client";
import type { MediaAssetResponse } from "@/lib/types";

type ReviewStepProps = {
  assets: MediaAssetResponse[];
  removedIds: Set<string>;
  favoriteIds: Set<string>;
  onToggleFavorite: (id: string) => void;
  allowAiAnalysis: boolean;
  busy: boolean;
  /** Uploads carry on in the background while the person reviews. */
  uploads: { total: number; done: number; failed: number; pending: number };
  onToggleRemoved: (id: string) => void;
  onBack: () => void;
  onAllowAiAnalysis: (allowed: boolean) => void;
  onContinue: () => void;
};

type ReviewGridProps = Pick<ReviewStepProps, "assets" | "removedIds" | "favoriteIds" | "onToggleRemoved" | "onToggleFavorite">;

/** Memoised: with hundreds of photos it only redraws when the photos or choices change, not on every upload tick. */
const ReviewGrid = memo(function ReviewGrid({ assets, removedIds, favoriteIds, onToggleRemoved, onToggleFavorite }: ReviewGridProps) {
  return (
            <ul aria-label="Review uploaded media" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {assets.map((asset, index) => {
              const removed = removedIds.has(asset.id);
              const favorite = favoriteIds.has(asset.id) && !removed;
              const label = `Moment ${index + 1}${removed ? ", excluded from movie" : ", included in movie"}`;

              return (
                <li key={asset.id} className="relative">
                  <Button
                    type="button"
                    variant="ghost"
                    aria-label={label}
                    aria-pressed={!removed}
                    onClick={() => onToggleRemoved(asset.id)}
                    className="group relative aspect-[4/3] h-auto w-full overflow-hidden rounded-[8px] border border-border bg-secondary p-0 shadow-sm transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                  >
                    {/* The backend serves private session media directly; it is not available to Next's image optimizer. */}
                    {asset.media_type === "video" && !asset.thumbnail_path ? (
                      // Videos have no server thumbnail: show the first frame
                      // (metadata + one frame), not the whole file as an <img>.
                      <video
                        src={`${mediaFileUrl(asset.storage_path)}#t=0.1`}
                        muted
                        playsInline
                        preload="metadata"
                        aria-hidden="true"
                        className={`size-full object-cover transition ${removed ? "opacity-35 grayscale" : "group-hover:scale-[1.02]"}`}
                      />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={mediaFileUrl(asset.thumbnail_path ?? asset.storage_path)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className={`size-full object-cover transition ${removed ? "opacity-35 grayscale" : "group-hover:scale-[1.02]"}`}
                      />
                    )}
                    <span
                      className={`absolute right-2 top-2 flex size-6 items-center justify-center rounded-full ${removed ? "bg-black/65 text-white" : "bg-success text-black"}`}
                    >
                      {removed ? <X aria-hidden="true" className="size-3.5" /> : <Check aria-hidden="true" className="size-3.5" />}
                    </span>
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 to-transparent px-3 pb-2.5 pt-8 text-left text-[10px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      {removed ? "Leave out of movie" : "Include in movie"}
                    </span>
                  </Button>
                  {!removed && (
                    <button
                      type="button"
                      onClick={() => onToggleFavorite(asset.id)}
                      aria-pressed={favorite}
                      aria-label={favorite ? `Moment ${index + 1} is a favourite. Remove star` : `Star moment ${index + 1} as a favourite`}
                      title={favorite ? "Favourite: always featured" : "Star as a favourite"}
                      className={`absolute left-2 top-2 flex size-8 items-center justify-center rounded-full shadow-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${favorite ? "bg-[#f6b93b] text-[#3d2500]" : "bg-black/45 text-white hover:bg-black/65"}`}
                    >
                      <Star aria-hidden="true" className={`size-4 ${favorite ? "fill-current" : ""}`} strokeWidth={2} />
                    </button>
                  )}
                </li>
              );
            })}
            </ul>
  );
});

export function ReviewStep({ assets, removedIds, favoriteIds, onToggleFavorite, allowAiAnalysis, busy, uploads, onToggleRemoved, onBack, onAllowAiAnalysis, onContinue }: ReviewStepProps) {
  return (
    <FlowShell contentClassName="max-w-4xl">
      <PageHeader
        eyebrow="Your camera roll"
        title="Keep the moments that feel like you."
        description={`Everything starts in. Tap a frame to leave it out. Star up to ${MAX_FAVORITES} favourites and they will always be featured in your movie.`}
        action={<Button variant="outline" onClick={onBack}>Add more photos</Button>}
      />

      <CameraRollProgress currentStep={2} />

      {uploads.pending > 0 && (
        <div role="status" className="mb-4 flex items-center gap-3 rounded-[8px] border border-border bg-card px-4 py-3 text-sm text-foreground">
          <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin" />
          <span>
            Uploading your photos in the background: <span className="font-semibold tabular-nums">{uploads.done}</span> of <span className="tabular-nums">{uploads.total}</span> ready. Start choosing now, more appear as they finish.
          </span>
        </div>
      )}
      {uploads.pending === 0 && uploads.failed > 0 && (
        <p role="alert" className="mb-4 rounded-[8px] border border-destructive/25 bg-destructive/5 px-4 py-3 text-xs leading-5 text-foreground">
          {uploads.failed === 1 ? "1 photo didn't upload." : `${uploads.failed} photos didn't upload.`} Use Add more photos to retry {uploads.failed === 1 ? "it" : "them"}, or continue without.
        </p>
      )}

      <form
        onSubmit={(event) => {
          event.preventDefault();
          onContinue();
        }}
      >
        {assets.length ? (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-border bg-card px-4 py-3">
              <p className="text-sm font-semibold text-foreground">Your movie, so far</p>
              <div className="flex items-center gap-2 text-xs">
                <span className="rounded-full bg-primary/10 px-2.5 py-1 font-medium text-primary">{assets.length - removedIds.size} kept</span>
                {removedIds.size > 0 && <span className="rounded-full bg-secondary px-2.5 py-1 text-muted-foreground">{removedIds.size} set aside</span>}
                {favoriteIds.size > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#fbeccb] px-2.5 py-1 font-medium text-[#8a5a12]">
                    <Star aria-hidden="true" className="size-3 fill-current" />
                    {favoriteIds.size}/{MAX_FAVORITES} favourites
                  </span>
                )}
              </div>
            </div>
            <ReviewGrid assets={assets} removedIds={removedIds} favoriteIds={favoriteIds} onToggleRemoved={onToggleRemoved} onToggleFavorite={onToggleFavorite} />
          </>
        ) : uploads.pending > 0 ? (
          <p className="rounded-[8px] border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">Getting your first photos ready…</p>
        ) : (
          <EmptyState
            title="No uploads to review yet"
            description="Add a photo or video to continue."
            action={<Button variant="outline" onClick={onBack}>Choose media</Button>}
            className="bg-card/80"
          />
        )}

        <div className="mt-7 flex items-start gap-3 rounded-[10px] border border-[#e8d8ca] bg-[#f4ece4] p-4 sm:p-5">
          <Checkbox
            id="ai-analysis-consent"
            checked={allowAiAnalysis}
            onCheckedChange={(checked) => onAllowAiAnalysis(checked === true)}
            className="mt-0.5"
          />
          <Label htmlFor="ai-analysis-consent" className="cursor-pointer text-sm leading-relaxed text-foreground/80">
            <Sparkles aria-hidden="true" className="mr-1 inline size-3.5 text-[#9e674e]" strokeWidth={1.75} />
            Let AI suggest captions and themes for these photos. Optional; your photos are not made public.
          </Label>
        </div>

        <div className="mt-7 flex justify-center">
          <Button type="submit" size="lg" disabled={busy || uploads.pending > 0} className="w-full rounded-[8px] shadow-sm transition-transform duration-200 hover:-translate-y-0.5 sm:w-auto sm:min-w-56">
            {busy ? "Saving review…" : uploads.pending > 0 ? `Uploading… ${uploads.done}/${uploads.total}` : "Continue"}
          </Button>
        </div>
      </form>
    </FlowShell>
  );
}
