"use client";

import { useState, type KeyboardEvent } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { ChapterShell } from "@/components/layout/ChapterShell";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api-client";
import { useJourneyStore } from "@/store/journeyStore";

const EMOJI_PALETTE = [
  "😂", "🥰", "😭", "🥳", "😍", "😎", "🤯", "😩",
  "🔥", "✨", "💀", "😵", "🙃", "😤", "🙏", "🙌",
  "🏖️", "✈️", "🎓", "💔", "❤️", "🏆", "🐶", "🎉",
];

const MAX_EMOJIS = 5;

const EMOJI_GRAPHEME = /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[0-9#*]️?⃣/u;

/** Splits typed or pasted text into whole emojis (keeps skin tones, flags and ZWJ families intact). */
function extractEmojis(text: string): string[] {
  const segments =
    typeof Intl !== "undefined" && "Segmenter" in Intl
      ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), (s) => s.segment)
      : Array.from(text);
  return segments.filter((segment) => EMOJI_GRAPHEME.test(segment));
}

export function ChapterEmojis({ sessionId, onDone, onBack }: { sessionId: string; onDone: () => void; onBack?: () => void }) {
  const { emojis, setEmojis } = useJourneyStore();
  const [selected, setSelected] = useState<string[]>(emojis);
  const [draft, setDraft] = useState("");
  const [hint, setHint] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const full = selected.length >= MAX_EMOJIS;

  const toggle = (emoji: string) => {
    setHint(null);
    setSelected((prev) =>
      prev.includes(emoji) ? prev.filter((e) => e !== emoji) : prev.length < MAX_EMOJIS ? [...prev, emoji] : prev
    );
  };

  const addOwn = () => {
    const found = extractEmojis(draft);
    if (found.length === 0) {
      setHint(draft.trim() ? "Only emojis go here. Use your emoji keyboard (Windows key + . on a PC)." : null);
      return;
    }
    const fresh = found.filter((emoji, index) => !selected.includes(emoji) && found.indexOf(emoji) === index);
    const room = MAX_EMOJIS - selected.length;
    setSelected((prev) => [...prev, ...fresh.slice(0, room)]);
    setHint(fresh.length > room ? `Only ${MAX_EMOJIS} fit. Remove one to swap it in.` : null);
    setDraft("");
  };

  const handleContinue = async () => {
    setSaving(true);
    try {
      if (selected.length > 0) {
        await api.submitAnswer({
          sessionId,
          questionId: "emojis",
          answerType: "emoji",
          answerValue: { emojis: selected },
        });
      }
      setEmojis(selected);
      onDone();
    } catch {
      toast.error("We couldn't save your emoji choices. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <ChapterShell
      step={1}
      totalSteps={6}
      eyebrow="Chapter Two"
      title="Your year, in emojis."
      subtitle={`Pick up to ${MAX_EMOJIS} that sum it up, or add your own.`}
      onSkip={onDone}
      onBack={onBack}
      onContinue={handleContinue}
      continueDisabled={false}
      continueLoading={saving}
    >
      <div>
        <p role="status" aria-live="polite" className="sr-only">{selected.length} of {MAX_EMOJIS} emojis selected.</p>
        {selected.length > 0 && (
          <ul aria-label="Selected emojis" className="surface-chrome mb-4 flex min-h-14 flex-wrap items-center gap-2 rounded-[8px] px-3 py-2.5">
            {selected.map((emoji) => (
              <li key={emoji}>
                <button
                  type="button"
                  onClick={() => toggle(emoji)}
                  aria-label={`Remove ${emoji}`}
                  className="group relative flex size-11 items-center justify-center rounded-lg text-2xl transition hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="emoji-font">{emoji}</span>
                  <span className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full bg-foreground text-background opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                    <X aria-hidden="true" className="size-2.5" strokeWidth={2.5} />
                  </span>
                </button>
              </li>
            ))}
            <li className="ml-auto pr-1 text-xs tabular-nums text-muted-foreground">{selected.length}/{MAX_EMOJIS}</li>
          </ul>
        )}
        <fieldset>
          <legend className="sr-only">Choose up to {MAX_EMOJIS} emojis for your year</legend>
          <ul className="grid grid-cols-6 gap-2">
            {EMOJI_PALETTE.map((emoji) => {
              const isSelected = selected.includes(emoji);
              return (
                <li key={emoji}>
                  <Button
                    variant={isSelected ? "primary" : "glass"}
                    aria-pressed={isSelected}
                    aria-label={`${emoji}${isSelected ? ", selected" : ""}`}
                    onClick={() => toggle(emoji)}
                    className={`emoji-font aspect-square h-auto w-full rounded-[8px] p-0 text-xl ${isSelected ? "ring-1 ring-primary" : ""}`}
                  >
                    {emoji}
                  </Button>
                </li>
              );
            })}
          </ul>
        </fieldset>

        {/* Not a <form>: ChapterShell already wraps the chapter in one, and Enter here must add, not continue. */}
        <div className="mt-4">
          <Label htmlFor="own-emojis" className="caption-micro !text-[10px]">Not here? Add your own</Label>
          <div className="mt-2 flex gap-2">
            <input
              id="own-emojis"
              value={draft}
              onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addOwn();
                }
              }}
              onChange={(e) => {
                setDraft(e.target.value);
                setHint(null);
              }}
              disabled={full}
              placeholder={full ? `That's ${MAX_EMOJIS}. Remove one to add another.` : "Type or paste emojis, e.g. 🗽🍕"}
              autoComplete="off"
              aria-describedby={hint ? "own-emojis-hint" : undefined}
              className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-card/80 px-3.5 text-[15px] text-foreground outline-none transition placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60"
            />
            <Button type="button" onClick={addOwn} variant="outline" disabled={full || !draft.trim()} className="h-11 rounded-lg px-4">
              Add
            </Button>
          </div>
          {hint && (
            <p id="own-emojis-hint" role="alert" className="mt-2 text-xs text-muted-foreground">
              {hint}
            </p>
          )}
        </div>
      </div>
    </ChapterShell>
  );
}
