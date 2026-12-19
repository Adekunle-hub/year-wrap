"use client";

import { AlertCircle, Camera, Check, Film, Loader2, RotateCw, ShieldCheck, Upload, X } from "lucide-react";
import { useId, useState } from "react";
import { FlowShell } from "@/components/layout/FlowShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { CameraRollProgress } from "@/features/camera-roll/components/CameraRollProgress";
import { FindMePanel } from "@/features/camera-roll/components/FindMePanel";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { LocalFile } from "@/features/camera-roll/hooks/useCameraRollFlow";

type UploadStepProps = {
  files: LocalFile[];
  busy: boolean;
  onSelect: (files: FileList | File[]) => void;
  onRetry: (key: string) => void;
  onRemove: (key: string) => void;
  onContinue: () => void;
};

export function UploadStep({ files, busy, onSelect, onRetry, onRemove, onContinue }: UploadStepProps) {
  const inputId = useId();
  const failedCount = files.filter((file) => file.status === "error").length;
  const firstError = files.find((file) => file.status === "error" && file.error)?.error?.replace(/\.$/, "");
  const uploadingCount = files.filter((file) => file.status === "uploading" || file.status === "queued").length;
  const [isDragging, setIsDragging] = useState(false);

  return (
    <FlowShell contentClassName="max-w-4xl">
      <PageHeader
        eyebrow="Your camera roll"
        title="Start with the moments you kept."
        description="Add photos and video from your device. You’ll choose what makes the final film, one frame at a time."
      />

      <CameraRollProgress currentStep={1} />

      <div
        onDragEnter={(event) => {
          if (event.dataTransfer.types.includes("Files")) setIsDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          if (event.dataTransfer.types.includes("Files")) setIsDragging(true);
        }}
        onDragLeave={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsDragging(false);
          if (event.dataTransfer.files.length) onSelect(event.dataTransfer.files);
        }}
        className={`group relative overflow-hidden rounded-[10px] border-2 border-dashed transition duration-200 ${isDragging ? "border-primary bg-primary/10 shadow-[0_0_0_5px_rgba(30,67,56,0.08)]" : "border-[#d5cfc3] bg-card hover:border-primary/45 hover:bg-white"}`}
      >
        <Input
          id={inputId}
          type="file"
          accept="image/*,video/*"
          multiple
          className="peer sr-only"
          aria-label="Choose photos and videos"
          onChange={(event) => {
            const selected = event.currentTarget.files;
            if (selected?.length) onSelect(selected);
            event.currentTarget.value = "";
          }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,rgba(217,138,104,0.1),transparent_58%)]" />
        <Label
          htmlFor={inputId}
          className="relative flex min-h-[250px] cursor-pointer flex-col items-center justify-center px-6 py-8 text-center sm:min-h-[285px] sm:py-10"
        >
          <span aria-hidden="true" className="relative mb-5 flex h-[72px] w-40 items-center justify-center">
            <span className="absolute left-5 top-3 flex size-14 -rotate-12 items-center justify-center rounded-[10px] border border-[#e6cdbd] bg-[#f3e5dc] text-[#9e674e] shadow-sm transition-transform duration-300 group-hover:-rotate-6">
              <Camera className="size-5" strokeWidth={1.6} />
            </span>
            <span className="absolute right-5 top-2 flex size-14 rotate-12 items-center justify-center rounded-[10px] border border-[#d7e1d8] bg-[#e6eee6] text-[#547062] shadow-sm">
              <Film className="size-5" strokeWidth={1.6} />
            </span>
            <span className="relative z-[1] flex size-14 items-center justify-center rounded-[10px] border border-border bg-card text-primary shadow-md transition-transform duration-300 group-hover:-translate-y-1">
              <Upload className="size-5" strokeWidth={1.8} />
            </span>
          </span>
          <span className="text-base font-semibold tracking-tight text-foreground sm:text-lg">{isDragging ? "Drop them here" : "Drop photos and videos here"}</span>
          <span className="mt-2 text-sm text-muted-foreground">or <span className="font-semibold text-primary underline underline-offset-4">browse your device</span></span>
          <span className="mt-5 inline-flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="size-3.5 text-primary" strokeWidth={1.7} />
            Your media stays private. You approve every moment.
          </span>
        </Label>
      </div>

      <FindMePanel onUse={onSelect} />

      {files.length > 0 && (
        <section className="mt-7" aria-labelledby="uploads-title">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 id="uploads-title" className="text-sm font-semibold text-foreground">Your selected moments</h2>
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-medium text-muted-foreground">{files.length} {files.length === 1 ? "file" : "files"}</span>
          </div>
          <ul aria-label="Selected media uploads" className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {files.map((file) => (
            <li key={file.key} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-card">
              {/* Blob URLs are local previews and are intentionally loaded without the Next image optimizer. */}
              {file.previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={file.previewUrl} alt="" decoding="async" className="size-full object-cover" />
              ) : (
                <span aria-hidden="true" className="block size-full animate-pulse bg-secondary" />
              )}
              <span className="sr-only">{file.name}</span>
              {file.status === "queued" && (
                <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[11px] font-semibold text-white">
                  Waiting…
                </span>
              )}
              {file.status === "uploading" && (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/60 text-white">
                  <Loader2 aria-hidden="true" className="size-4 animate-spin" />
                  <progress aria-label={`Uploading ${file.name}`} max={100} value={file.progress} className="movie-progress w-3/4" />
                  <span aria-hidden="true" className="text-xs tabular-nums">{file.progress}%</span>
                </span>
              )}
              {file.status === "done" && (
                <StatusBadge status="complete" className="absolute right-1 top-1" aria-label={`${file.name} uploaded`}>
                  <Check aria-hidden="true" className="size-3" />
                  Ready
                </StatusBadge>
              )}
              {file.status === "error" && (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/65 px-1.5 text-center text-white" title={file.error}>
                  <AlertCircle aria-hidden="true" className="size-4 text-[#ff9b8a]" />
                  <span className="text-[11px] font-semibold leading-tight">Didn&apos;t upload</span>
                  {file.error && <span className="line-clamp-3 text-[9px] leading-tight opacity-80">{file.error}</span>}
                  <button
                    type="button"
                    onClick={() => onRetry(file.key)}
                    aria-label={`Retry uploading ${file.name}${file.error ? `. Last error: ${file.error}` : ""}`}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-white px-2.5 text-[11px] font-semibold text-foreground transition hover:bg-white/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                  >
                    <RotateCw aria-hidden="true" className="size-3" />
                    Retry
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={() => onRemove(file.key)}
                aria-label={file.status === "uploading" || file.status === "queued" ? `Cancel upload of ${file.name}` : `Remove ${file.name}`}
                title={file.status === "uploading" || file.status === "queued" ? "Cancel upload" : "Remove"}
                className="absolute left-1 top-1 flex size-7 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <X aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
              </button>
            </li>
          ))}
          </ul>
          {failedCount > 0 && (
            <p role="alert" className="mt-3 flex items-start gap-2 rounded-[8px] border border-destructive/25 bg-destructive/5 px-3.5 py-2.5 text-xs leading-5 text-foreground">
              <AlertCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-destructive" />
              <span>
                {failedCount === 1 ? "1 file didn't upload." : `${failedCount} files didn't upload.`}
                {firstError ? ` Reason: ${firstError}.` : ""} Tap Retry, or remove {failedCount === 1 ? "it" : "them"} with × and add {failedCount === 1 ? "it" : "them"} again. You can also continue without {failedCount === 1 ? "it" : "them"}.
              </span>
            </p>
          )}
        </section>
      )}

      <div className="mt-7 flex flex-col items-center gap-3">
        <Button size="lg" onClick={onContinue} disabled={files.length === 0 || busy} className="w-full rounded-[8px] shadow-sm transition-transform duration-200 hover:-translate-y-0.5 sm:w-auto sm:min-w-56">
          {busy ? "Loading uploads…" : <>Continue{files.length > 0 && <> · <span className="tabular-nums">{files.length}</span></>}</>}
        </Button>
        {!files.length && <p className="text-xs text-muted-foreground">Choose at least one photo or video to continue.</p>}
        {files.length > 0 && uploadingCount > 0 && (
          <p className="text-xs text-muted-foreground">{uploadingCount} still uploading. Continue now, they keep uploading while you choose.</p>
        )}
      </div>
    </FlowShell>
  );
}
