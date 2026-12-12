"use client";

import { useState, useEffect } from "react";
import { toast } from "sonner";
import { AnswerInput, type AnswerValue } from "./AnswerInput";
import { ChapterShell } from "@/components/layout/ChapterShell";
import { SoundtrackPicker } from "@/components/shared/SoundtrackPicker";
import { ThemePicker } from "@/components/shared/ThemePicker";
import { api } from "@/lib/api-client";
import { uploadVoiceNote } from "@/lib/upload";
import type { ThemeId } from "@/lib/theme";
import { useJourneyStore } from "@/store/journeyStore";

export function ChapterNextChapter({
  sessionId,
  finishLabel,
  showSoundtrack = true,
  onDone,
  onBack,
}: {
  sessionId: string;
  finishLabel: string;
  /** Full Experience picks its song on the camera-roll finish step instead. */
  showSoundtrack?: boolean;
  onDone: () => void;
  onBack?: () => void;
}) {
  const { theme, setTheme } = useJourneyStore();
  const [answer, setAnswer] = useState<AnswerValue>(null);
  // Upload the voice note as soon as it's recorded, not when Continue is pressed.
  const recorded = answer?.kind === "voice" ? answer.blob : null;
  useEffect(() => {
    if (recorded) void uploadVoiceNote(sessionId, recorded, "next-chapter.webm", "next_chapter").catch(() => undefined);
  }, [recorded, sessionId]);
  const [selectedTheme, setSelectedTheme] = useState<ThemeId>(theme ?? "cinematic");
  const [saving, setSaving] = useState(false);

  const handleContinue = async () => {
    setSaving(true);
    try {
      const themeSaved = api.patchSession(sessionId, { selected_theme: selectedTheme });
      if (answer?.kind === "voice") {
        const { assetId } = await uploadVoiceNote(sessionId, answer.blob, "next-chapter.webm", "next_chapter");
        await api.submitAnswer({ sessionId, questionId: "next_chapter", answerType: "voice", answerValue: { asset_id: assetId, ...(answer.transcript ? { text: answer.transcript, transcript_source: "browser" } : {}) } });
      } else if (answer?.kind === "text" && answer.text.trim()) {
        await api.submitAnswer({
          sessionId,
          questionId: "next_chapter",
          answerType: "text",
          answerValue: { text: answer.text.trim() },
        });
      }
      await themeSaved;
      setTheme(selectedTheme);
      onDone();
    } catch {
      toast.error("We couldn't save this chapter. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ChapterShell
      step={5}
      totalSteps={6}
      eyebrow="Chapter Six"
      title="What's next?"
      subtitle="And — what should this movie feel like?"
      onBack={onBack}
      onContinue={handleContinue}
      continueLabel={finishLabel}
      continueLoading={saving}
    >
      <div className="space-y-6">
        <AnswerInput value={answer} onChange={setAnswer} label="What are you looking forward to?" placeholder="What are you looking forward to?" />

        <ThemePicker
          value={selectedTheme}
          onValueChange={setSelectedTheme}
          idPrefix="story-theme"
          title="Choose the movie's visual mood"
          hint="Pick a style. You can change it before the film is made."
        />

        {showSoundtrack && <SoundtrackPicker sessionId={sessionId} />}
      </div>
    </ChapterShell>
  );
}
