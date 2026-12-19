"use client";

import { useState } from "react";
import { Clapperboard, Compass, Heart, Laugh, LifeBuoy, PenLine, RotateCcw, Sparkles, Zap } from "lucide-react";
import { toast } from "sonner";
import { ChapterShell } from "@/components/layout/ChapterShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { api } from "@/lib/api-client";
import { GENRE_LABELS, GENRES, type Genre } from "@/lib/theme";
import { useJourneyStore } from "@/store/journeyStore";

const GENRE_ICONS = {
  comedy: Laugh,
  rom_com: Heart,
  adventure: Compass,
  survival_documentary: LifeBuoy,
  drama: Clapperboard,
  comeback_story: RotateCcw,
  absolute_chaos: Zap,
  a_little_bit_of_everything: Sparkles,
} satisfies Record<Genre, typeof Clapperboard>;

export function ChapterOpening({ sessionId, onDone, onBack }: { sessionId: string; onDone: () => void; onBack?: () => void }) {
  const { firstName, genre, customGenre: savedCustomGenre, setFirstName, setGenre, setCustomGenre } = useJourneyStore();
  const [name, setName] = useState(firstName);
  const [selectedGenre, setSelectedGenre] = useState<Genre | null>(savedCustomGenre ? null : genre);
  const [customGenre, setCustomGenreText] = useState(savedCustomGenre);
  const ownGenre = customGenre.trim();
  const [saving, setSaving] = useState(false);

  const handleContinue = async () => {
    setSaving(true);
    try {
      // Both saves at once rather than one after the other.
      await Promise.all([
        name.trim() ? api.patchSession(sessionId, { first_name: name.trim() }) : null,
        ownGenre
          ? // Typed genre: "text" carries the words; "genre" marks it as custom.
            api.submitAnswer({
              sessionId,
              questionId: "genre",
              answerType: "text",
              answerValue: { genre: "custom", text: ownGenre },
            })
          : selectedGenre
            ? api.submitAnswer({
                sessionId,
                questionId: "genre",
                answerType: "choice",
                answerValue: { genre: selectedGenre },
              })
            : null,
      ]);
      setFirstName(name.trim());
      setGenre(ownGenre ? null : selectedGenre);
      setCustomGenre(ownGenre);
      onDone();
    } catch {
      toast.error("We couldn't save this chapter. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ChapterShell
      step={0}
      totalSteps={6}
      eyebrow="Chapter One"
      title="Let's set the scene."
      subtitle="Who's this movie about, and what genre was the year?"
      onSkip={onDone}
      onBack={onBack}
      onContinue={handleContinue}
      continueDisabled={!name.trim() && !selectedGenre && !ownGenre}
      continueLoading={saving}
    >
      <div className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="story-first-name" className="caption-micro !text-[10px]">Your first name <span className="text-muted-foreground">(optional)</span></Label>
          <Input
            id="story-first-name"
            autoComplete="given-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Alex"
            maxLength={60}
            className="rounded-lg bg-card/80 text-[15px]"
          />
        </div>

        <fieldset>
          <legend className="caption-micro mb-2 !text-[10px]">What genre was your year?</legend>
          <RadioGroup
            value={selectedGenre ?? ""}
            onValueChange={(value) => {
              setSelectedGenre(value as Genre);
              setCustomGenreText("");
            }}
            aria-label="Choose a genre for your year"
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            {GENRES.map((genreOption) => {
              const id = `year-genre-${genreOption}`;
              const selected = selectedGenre === genreOption;
              const Icon = GENRE_ICONS[genreOption];
              return (
                <Label
                  key={genreOption}
                  htmlFor={id}
                  className={`flex cursor-pointer items-center gap-3 rounded-[8px] border px-3.5 py-3 text-sm transition-[border-color,background-color,box-shadow] duration-200 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
                    selected ? "border-primary bg-primary/[0.06] text-foreground shadow-[0_0_0_1px_var(--primary)]" : "border-border bg-background hover:border-primary/30 hover:bg-card"
                  }`}
                >
                  <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${selected ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
                    <Icon aria-hidden="true" className="size-4" strokeWidth={1.65} />
                  </span>
                  <span className="min-w-0 flex-1 text-xs font-medium text-foreground sm:text-sm">{GENRE_LABELS[genreOption]}</span>
                  <RadioGroupItem id={id} value={genreOption} aria-label={GENRE_LABELS[genreOption]} />
                </Label>
              );
            })}
          </RadioGroup>

          <div
            className={`mt-2 flex items-center gap-3 rounded-[8px] border px-3.5 py-2.5 transition-[border-color,background-color,box-shadow] duration-200 focus-within:ring-2 focus-within:ring-ring ${
              ownGenre ? "border-primary bg-primary/[0.06] shadow-[0_0_0_1px_var(--primary)]" : "border-border bg-background"
            }`}
          >
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${ownGenre ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>
              <PenLine aria-hidden="true" className="size-4" strokeWidth={1.65} />
            </span>
            <Label htmlFor="year-genre-custom" className="sr-only">Or name your own genre</Label>
            <input
              id="year-genre-custom"
              value={customGenre}
              onChange={(e) => {
                setCustomGenreText(e.target.value);
                if (e.target.value.trim()) setSelectedGenre(null);
              }}
              placeholder="Or write your own, e.g. Villain origin story"
              maxLength={40}
              autoComplete="off"
              className="min-w-0 flex-1 bg-transparent py-1.5 text-xs font-medium text-foreground outline-none placeholder:font-normal placeholder:text-muted-foreground sm:text-sm"
            />
          </div>
        </fieldset>
      </div>
    </ChapterShell>
  );
}
