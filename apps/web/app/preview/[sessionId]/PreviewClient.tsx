"use client";

import { useParams } from "next/navigation";
import { FlowShell } from "@/components/layout/FlowShell";
import { PreviewError } from "@/features/preview/components/PreviewError";
import { PreviewProgress } from "@/features/preview/components/PreviewProgress";
import { PreviewReady } from "@/features/preview/components/PreviewReady";
import { useMoviePreview } from "@/features/preview/hooks/useMoviePreview";

export default function PreviewClient() {
  const { sessionId } = useParams<{ sessionId: string }>();
  return <MoviePreview key={sessionId} sessionId={sessionId} />;
}

function MoviePreview({ sessionId }: { sessionId: string }) {
  const preview = useMoviePreview(sessionId);

  return (
    <FlowShell contentClassName="max-w-4xl items-center">
      {(preview.stage === "working" || preview.stage === "rendering") && (
        <PreviewProgress
          stage={preview.stage}
          statusText={preview.statusText}
          renderStatus={preview.renderStatus}
          progress={preview.progress}
          queuedForSec={preview.queuedForSec}
          queuedHintSeconds={preview.queuedHintSeconds}
          inBrowser={preview.inBrowser}
          storyboard={preview.storyboard}
          jobId={preview.renderJobId}
        />
      )}
      {preview.stage === "failed" && <PreviewError message={preview.errorMessage} onRetry={preview.retry} />}
      {preview.stage === "ready" && (
        <PreviewReady
          sessionId={sessionId}
          downloadUrl={preview.downloadUrl}
          shareUrl={preview.shareUrl}
          copied={preview.copied}
          onShare={preview.createShareLink}
          onCopy={preview.copyShareLink}
          soundtrack={preview.storyboard?.soundtrack ?? null}
        />
      )}
    </FlowShell>
  );
}
