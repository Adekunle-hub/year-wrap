"use client";

import { useParams, useRouter } from "next/navigation";
import { FinishStep } from "@/features/camera-roll/components/FinishStep";
import { ReviewStep } from "@/features/camera-roll/components/ReviewStep";
import { UploadStep } from "@/features/camera-roll/components/UploadStep";
import { useCameraRollFlow } from "@/features/camera-roll/hooks/useCameraRollFlow";
import { startNewMovie } from "@/lib/renderWatch";

export default function CameraRollClient() {
  const { sessionId } = useParams<{ sessionId: string }>();
  return <CameraRollFlow key={sessionId} sessionId={sessionId} />;
}

function CameraRollFlow({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const flow = useCameraRollFlow(sessionId, () => {
    startNewMovie(sessionId);
    router.push(`/preview/${sessionId}`);
  });

  if (flow.phase === "upload") {
    return (
      <UploadStep
        files={flow.files}
        allUploadsSettled={flow.allUploadsSettled}
        busy={flow.busy}
        onSelect={flow.selectFiles}
        onRetry={flow.retryFile}
        onRemove={flow.removeFile}
        onContinue={flow.goToReview}
      />
    );
  }

  if (flow.phase === "review") {
    return (
      <ReviewStep
        assets={flow.assets}
        removedIds={flow.removedIds}
        favoriteIds={flow.favoriteIds}
        onToggleFavorite={flow.toggleFavorite}
        allowAiAnalysis={flow.allowAiAnalysis}
        busy={flow.busy}
        onToggleRemoved={flow.toggleRemoved}
        onBack={flow.backToUpload}
        onAllowAiAnalysis={flow.setAllowAiAnalysis}
        onContinue={flow.confirmReview}
      />
    );
  }

  return (
    <FinishStep
      sessionId={sessionId}
      name={flow.name}
      theme={flow.theme}
      busy={flow.busy}
      onNameChange={flow.setName}
      onThemeChange={flow.setTheme}
      onFinish={flow.finish}
    />
  );
}
