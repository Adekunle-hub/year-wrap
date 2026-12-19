"use client";

import { Check, ImagePlus, Loader2, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { makePreviewThumb } from "@/lib/previewThumb";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Input } from "@/components/ui/input";
import { uploadMediaWithRetry } from "@/lib/upload";

type Status = "idle" | "uploading" | "done" | "error";

export function UploadTile({
  sessionId,
  category,
  label,
  onUploaded,
}: {
  sessionId: string;
  category: string | null;
  label: string;
  onUploaded: (assetId: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();
  const [status, setStatus] = useState<Status>("idle");
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const handleFile = async (file: File) => {
    const mediaType = file.type.startsWith("video") ? "video" : "image";
    setPreviewUrl(null);
    // Small thumbnail (also works for videos), not the full-size original.
    void makePreviewThumb(file).then((url) => url && setPreviewUrl(url));
    setStatus("uploading");
    setError(null);
    let shown = -1;
    const onProgress = (value: number) => {
      const pct = Math.round(value);
      if (pct !== shown) setProgress((shown = pct));
    };
    try {
      const result = await uploadMediaWithRetry(sessionId, file, mediaType, category, onProgress);
      setStatus("done");
      onUploaded(result.assetId);
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Upload failed");
    }
  };

  const clear = () => {
    setStatus("idle");
    setPreviewUrl(null);
    setProgress(0);
    onUploaded(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  return (
    <div role="group" aria-label={label} className="surface-chrome relative flex aspect-[4/5] flex-col overflow-hidden rounded-[8px]">
      <Input
        id={inputId}
        ref={inputRef}
        type="file"
        accept="image/*,video/*"
        className="sr-only"
        aria-label={`Choose a photo or video for ${label}`}
        tabIndex={-1}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
          e.currentTarget.value = "";
        }}
      />
      {previewUrl ? (
        <>
          {/* Blob URLs are local previews and are intentionally loaded without the Next image optimizer. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="" decoding="async" className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
          {status === "uploading" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/45">
              <Loader2 aria-hidden="true" className="size-5 animate-spin text-white" />
              <progress aria-label={`Uploading ${label}`} max={100} value={progress} className="movie-progress w-3/4" />
              <span aria-hidden="true" className="caption-micro tabular-nums !text-[9px] text-white/80">{progress}%</span>
            </div>
          )}
          {status === "done" && (
            <StatusBadge status="complete" className="absolute right-2 top-2"><Check aria-hidden="true" className="size-3" />Added</StatusBadge>
          )}
          {status === "error" && (
            <span role="alert" className="absolute inset-x-2 bottom-2 rounded-md bg-destructive px-2 py-1 text-center text-[10px] text-white">{error}</span>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={clear}
            aria-label={`Remove ${label}`}
            className="absolute left-2 top-2 size-7 rounded-full bg-black/60 text-white hover:bg-black/80 hover:text-white"
          >
            <X aria-hidden="true" className="size-3.5" />
          </Button>
        </>
      ) : (
        <Button
          type="button"
          variant="ghost"
          onClick={() => inputRef.current?.click()}
          className="group flex h-full w-full whitespace-normal flex-col items-center justify-center gap-2 rounded-none border border-dashed border-transparent bg-[#f7f3ec] px-3 text-center text-muted-foreground transition-colors hover:border-primary/20 hover:bg-[#f0ebe1] hover:text-foreground"
        >
          <span className="flex size-10 items-center justify-center rounded-[8px] border border-border bg-card text-primary shadow-sm transition-transform duration-200 group-hover:-translate-y-0.5">
            <ImagePlus aria-hidden="true" className="size-[18px]" strokeWidth={1.7} />
          </span>
          <span className="max-w-full break-words text-balance text-xs font-semibold leading-snug text-foreground">{label}</span>
          <span className="text-[10px] text-muted-foreground">Add a photo</span>
        </Button>
      )}
    </div>
  );
}
