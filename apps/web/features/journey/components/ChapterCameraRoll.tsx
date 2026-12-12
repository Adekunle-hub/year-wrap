"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { AnswerInput, type AnswerValue } from "./AnswerInput";
import { ChapterShell } from "@/components/layout/ChapterShell";
import { UploadTile } from "./UploadTile";
import { api } from "@/lib/api-client";
import { uploadVoiceNote } from "@/lib/upload";
import { CAMERA_ROLL_PROMPTS } from "@/lib/types";

export function ChapterCameraRoll({ sessionId, onDone, onBack }: { sessionId: string; onDone: () => void; onBack?: () => void }) {
  const [secretStoryNote, setSecretStoryNote] = useState<AnswerValue>(null);
  // Upload the voice note as soon as it's recorded, not when Continue is pressed.
  const recorded = secretStoryNote?.kind === "voice" ? secretStoryNote.blob : null;
  useEffect(() => {
    if (recorded) void uploadVoiceNote(sessionId, recorded, "secret-story.webm", "secret_story").catch(() => undefined);
  }, [recorded, sessionId]);
  const [saving, setSaving] = useState(false);

  const handleContinue = async () => {
    setSaving(true);
    try {
      if (secretStoryNote?.kind === "voice") {
        const { assetId } = await uploadVoiceNote(sessionId, secretStoryNote.blob, "secret-story.webm", "secret_story");
        await api.submitAnswer({ sessionId, questionId: "secret_story_note", answerType: "voice", answerValue: { asset_id: assetId, ...(secretStoryNote.transcript ? { text: secretStoryNote.transcript, transcript_source: "browser" } : {}) } });
      } else if (secretStoryNote?.kind === "text" && secretStoryNote.text.trim()) {
        await api.submitAnswer({
          sessionId,
          questionId: "secret_story_note",
          answerType: "text",
          answerValue: { text: secretStoryNote.text.trim() },
        });
      }
      onDone();
    } catch {
      toast.error("We couldn't save your camera-roll answers. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ChapterShell
      step={2}
      totalSteps={6}
      eyebrow="Chapter Three"
      title="The Camera Roll Challenge."
      subtitle="Eight prompts. Upload what fits — skip anything that doesn't."
      onSkip={onDone}
      onBack={onBack}
      onContinue={handleContinue}
      continueLoading={saving}
      continueLabel="Continue"
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {CAMERA_ROLL_PROMPTS.map((prompt) => (
          <UploadTile key={prompt.id} sessionId={sessionId} category={prompt.id} label={prompt.label} onUploaded={() => {}} />
        ))}
      </div>

      <div className="mt-6">
        <p className="caption-micro mb-2 !text-[10px]">
          Got a secret story behind one of these? Tell us (optional).
        </p>
        <AnswerInput value={secretStoryNote} onChange={setSecretStoryNote} label="Story behind a photo" placeholder="What's the story?" />
      </div>
    </ChapterShell>
  );
}
