"use client";

import { Mic, Square, Type, RotateCcw } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { useVoiceRecorder } from "@/lib/useVoiceRecorder";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** transcript: live speech-to-text from the browser, when available (not shown to the person). */
export type AnswerValue = { kind: "text"; text: string } | { kind: "voice"; blob: Blob; transcript?: string } | null;

/** Shared text/voice answer entry — every skippable journey-chapter question (PRD: "voice/text/upload") uses this. */
export function AnswerInput({
  value,
  onChange,
  label,
  placeholder = "Type your answer…",
}: {
  value: AnswerValue;
  onChange: (value: AnswerValue) => void;
  label: string;
  placeholder?: string;
}) {
  const recorder = useVoiceRecorder();
  const inputId = useId();
  const [mode, setMode] = useState<"text" | "voice">(value?.kind === "voice" ? "voice" : "text");
  const audioUrl = recorder.audioUrl;

  // Heard live while recording and sent with the note (never shown): the
  // backend then only has to write the movie line, which takes seconds.
  const transcript = recorder.transcript;

  useEffect(() => {
    if (recorder.audioBlob) onChange({ kind: "voice", blob: recorder.audioBlob, transcript: transcript.trim() || undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recorder.audioBlob, transcript]);

  const switchToVoice = () => setMode("voice");
  const switchToText = () => {
    recorder.reset();
    setMode("text");
    if (value?.kind !== "text") onChange({ kind: "text", text: "" });
  };

  return (
    <div>
      <Tabs value={mode} onValueChange={(value) => (value === "text" ? switchToText() : switchToVoice())}>
        <TabsList aria-label="Choose how to answer" className="mb-4 h-10 rounded-[8px] border border-border bg-secondary/80 p-1">
          <TabsTrigger value="text" className="h-8 rounded-lg px-3"><Type aria-hidden="true" className="size-3.5" />Write it</TabsTrigger>
          <TabsTrigger value="voice" className="h-8 rounded-lg px-3"><Mic aria-hidden="true" className="size-3.5" />Say it</TabsTrigger>
        </TabsList>

        <TabsContent value="text" className="mt-0">
          <div>
            <Label htmlFor={inputId} className="mb-2 block text-sm font-semibold text-foreground">{label}</Label>
            <Textarea
              id={inputId}
              value={value?.kind === "text" ? value.text : ""}
              onChange={(event) => onChange({ kind: "text", text: event.target.value })}
              placeholder={placeholder}
              rows={4}
              maxLength={500}
              className="min-h-32 resize-y rounded-[8px] border-border bg-background px-4 py-3.5 text-[15px] leading-6 placeholder:text-muted-foreground/75 focus-visible:ring-primary/20"
            />
            <p className="mt-2 text-[11px] leading-5 text-muted-foreground">A few words are enough. You can leave this blank.</p>
          </div>
        </TabsContent>
        <TabsContent value="voice" className="mt-0">
          <div className="relative flex min-h-48 flex-col items-center justify-center gap-4 overflow-hidden rounded-[10px] border border-[#e8d8ca] bg-[#f4ece4] px-6 py-8 text-center">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(217,138,104,0.16),transparent_58%)]" />
            {recorder.audioBlob && audioUrl ? (
              <>
                <audio controls src={audioUrl} className="relative w-full max-w-lg" aria-label={`${label} audio recording`} />
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    recorder.reset();
                    onChange(null);
                  }}
                >
                  <RotateCcw aria-hidden="true" className="size-3.5" /> Re-record
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant={recorder.isRecording ? "danger" : "primary"}
                  size="icon"
                  onClick={recorder.isRecording ? recorder.stop : recorder.start}
                  aria-label={recorder.isRecording ? "Stop recording" : "Start recording"}
                  className={`relative size-[68px] rounded-full shadow-md transition-transform duration-200 hover:scale-105 ${recorder.isRecording ? "animate-pulse" : ""}`}
                >
                  {recorder.isRecording ? <Square aria-hidden="true" className="size-5 fill-current" /> : <Mic aria-hidden="true" className="size-5" />}
                </Button>
                {recorder.isRecording ? (
                  <>
                    <span aria-hidden="true" className="caption-micro !text-[10px] tabular-nums">
                      {recorder.elapsedSec}s / {recorder.maxSeconds}s — tap to stop
                    </span>
                    <span role="status" className="sr-only">Recording. Tap stop when you are finished.</span>
                  </>
                ) : (
                  <span className="relative space-y-1">
                    <span className="block text-sm font-semibold text-foreground">Record a thought in your own voice</span>
                    <span role="status" className="block text-xs text-muted-foreground">Tap to record · up to {recorder.maxSeconds} seconds</span>
                  </span>
                )}
                {recorder.error && <p role="alert" className="max-w-sm text-center text-xs text-destructive">{recorder.error}</p>}
              </>
            )}
          </div>
          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
            AI turns your voice note into a short line for your movie.
          </p>
        </TabsContent>
      </Tabs>
    </div>
  );
}
