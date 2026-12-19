"use client";

import { FlowShell } from "@/components/layout/FlowShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CameraRollProgress } from "@/features/camera-roll/components/CameraRollProgress";
import { SoundtrackPicker } from "@/components/shared/SoundtrackPicker";
import { ThemePicker } from "@/components/shared/ThemePicker";
import type { ThemeId } from "@/lib/theme";

type FinishStepProps = {
  sessionId: string;
  name: string;
  theme: ThemeId;
  busy: boolean;
  onNameChange: (name: string) => void;
  onThemeChange: (theme: ThemeId) => void;
  onFinish: () => void;
};

export function FinishStep({ sessionId, name, theme, busy, onNameChange, onThemeChange, onFinish }: FinishStepProps) {
  return (
    <FlowShell contentClassName="max-w-4xl">
      <PageHeader
        eyebrow="Your camera roll"
        title="Give the movie its finishing touch."
        description="Add your first name if you like, choose the visual mood that feels closest to your year, and pick its song."
      />

      <CameraRollProgress currentStep={3} />

      <form
        onSubmit={(event) => {
          event.preventDefault();
          onFinish();
        }}
      >
        <Card className="overflow-hidden rounded-[10px] bg-card shadow-[0_12px_36px_rgba(35,43,35,0.05)]">
          <CardContent className="space-y-7 p-5 sm:p-8">
            <div className="space-y-2">
              <Label htmlFor="camera-roll-name" className="text-sm font-semibold text-foreground">
                Your first name <span className="font-normal text-muted-foreground">Optional</span>
              </Label>
              <Input
                id="camera-roll-name"
                autoComplete="given-name"
                value={name}
                onChange={(event) => onNameChange(event.target.value)}
                placeholder="e.g. Alex"
                maxLength={60}
                className="mt-2 h-12 rounded-[8px] bg-background px-4"
              />
            </div>

            <ThemePicker
              value={theme}
              onValueChange={onThemeChange}
              idPrefix="camera-roll-theme"
              hint="You can preview the finished style before sharing."
            />

            <SoundtrackPicker sessionId={sessionId} />
          </CardContent>
        </Card>

        <div className="mt-6 flex justify-center">
          <Button type="submit" size="lg" disabled={busy} className="w-full rounded-[8px] shadow-sm transition-transform duration-200 hover:-translate-y-0.5 sm:w-auto sm:min-w-56">
            {busy ? "Starting your movie…" : "Create My Movie"}
          </Button>
        </div>
      </form>
    </FlowShell>
  );
}
