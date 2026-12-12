"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { AnswerInput, type AnswerValue } from "./AnswerInput";
import { ChapterShell } from "@/components/layout/ChapterShell";
import { UploadTile } from "./UploadTile";
import { api } from "@/lib/api-client";
import { uploadVoiceNote } from "@/lib/upload";

export function ChapterRealMoments({ sessionId, onDone, onBack }: { sessionId: string; onDone: () => void; onBack?: () => void }) {
  const [answer, setAnswer] = useState<AnswerValue>(null);
  // Upload the voice note as soon as it's recorded, not when Continue is pressed.
  const recorded = answer?.kind === "voice" ? answer.blob : null;
  useEffect(() => {
    if (recorded) void uploadVoiceNote(sessionId, recorded, "real-moment.webm", "real_moment").catch(() => undefined);
  }, [recorded, sessionId]);
  const [saving, setSaving] = useState(false);

  const handleContinue = async () => {
    setSaving(true);
    try {
      if (answer?.kind === "voice") {
        const { assetId } = await uploadVoiceNote(sessionId, answer.blob, "real-moment.webm", "real_moment");
        await api.submitAnswer({ sessionId, questionId: "real_moment", answerType: "voice", answerValue: { asset_id: assetId, ...(answer.transcript ? { text: answer.transcript, transcript_source: "browser" } : {}) } });
      } else if (answer?.kind === "text" && answer.text.trim()) {
        await api.submitAnswer({
          sessionId,
          questionId: "real_moment",
          answerType: "text",
          answerValue: { text: answer.text.trim() },
        });
      }
      onDone();
    } catch {
      toast.error("We couldn't save your answer. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ChapterShell
      step={4}
      totalSteps={6}
      eyebrow="Chapter Five"
      title="A real moment that mattered."
      subtitle="No filter needed — just something true. Add a photo if you have one."
      onSkip={onDone}
      onBack={onBack}
      onContinue={handleContinue}
      continueLoading={saving}
    >
      <div className="space-y-4">
        <AnswerInput value={answer} onChange={setAnswer} label="Describe a real moment that mattered" placeholder="What happened?" />
        <div className="w-28">
          <UploadTile sessionId={sessionId} category="real_moment" label="Add a photo" onUploaded={() => {}} />
        </div>
      </div>
    </ChapterShell>
  );
}
