"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { AnswerInput, type AnswerValue } from "./AnswerInput";
import { ChapterShell } from "@/components/layout/ChapterShell";
import { api } from "@/lib/api-client";
import { uploadVoiceNote } from "@/lib/upload";

export function ChapterPlotTwist({ sessionId, onDone, onBack }: { sessionId: string; onDone: () => void; onBack?: () => void }) {
  const [answer, setAnswer] = useState<AnswerValue>(null);
  // Upload the voice note as soon as it's recorded, not when Continue is pressed.
  const recorded = answer?.kind === "voice" ? answer.blob : null;
  useEffect(() => {
    if (recorded) void uploadVoiceNote(sessionId, recorded, "plot-twist.webm", "plot_twist").catch(() => undefined);
  }, [recorded, sessionId]);
  const [saving, setSaving] = useState(false);

  const handleContinue = async () => {
    setSaving(true);
    try {
      if (answer?.kind === "voice") {
        const { assetId } = await uploadVoiceNote(sessionId, answer.blob, "plot-twist.webm", "plot_twist");
        await api.submitAnswer({ sessionId, questionId: "plot_twist", answerType: "voice", answerValue: { asset_id: assetId, ...(answer.transcript ? { text: answer.transcript, transcript_source: "browser" } : {}) } });
      } else if (answer?.kind === "text" && answer.text.trim()) {
        await api.submitAnswer({
          sessionId,
          questionId: "plot_twist",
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
      step={3}
      totalSteps={6}
      eyebrow="Chapter Four"
      title="What was the plot twist?"
      subtitle="Every good story has one — something nobody saw coming."
      onSkip={onDone}
      onBack={onBack}
      onContinue={handleContinue}
      continueLoading={saving}
    >
      <AnswerInput value={answer} onChange={setAnswer} label="What was the plot twist?" placeholder="Tell us what happened…" />
    </ChapterShell>
  );
}
