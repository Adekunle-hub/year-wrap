"use client";

import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { THEME_DESCRIPTIONS, THEME_LABELS, THEMES, type ThemeId } from "@/lib/theme";

const SWATCHES: Record<ThemeId, [string, string, string]> = {
  cinematic: ["#172620", "#bd754e", "#e8bb76"],
  beautiful_chaos: ["#533f70", "#ef8c73", "#85d6c8"],
  nostalgic: ["#e4b989", "#a65f43", "#f5e7cf"],
  minimal: ["#333d39", "#b4b8a9", "#f1eee6"],
};

export function ThemePicker({
  value,
  onValueChange,
  idPrefix,
  title = "Choose a look for the film",
  hint = "Pick the mood that feels closest to your year.",
}: {
  value: ThemeId;
  onValueChange: (theme: ThemeId) => void;
  idPrefix: string;
  title?: string;
  hint?: string;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-foreground">{title}</legend>
      <p className="mb-4 mt-1 text-xs leading-5 text-muted-foreground">{hint}</p>
      <RadioGroup
        value={value}
        onValueChange={(next) => onValueChange(next as ThemeId)}
        aria-label={title}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {THEMES.map((theme) => {
          const selected = theme === value;
          const id = `${idPrefix}-${theme}`;

          return (
            <Label
              key={theme}
              htmlFor={id}
              className={`group flex cursor-pointer flex-col gap-4 rounded-[10px] border p-4 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
                selected ? "border-primary bg-primary/[0.04] shadow-[0_0_0_1px_var(--primary)]" : "border-border bg-background hover:border-primary/35"
              }`}
            >
              <span aria-hidden="true" className="flex h-12 gap-1.5 overflow-hidden rounded-[8px]">
                {SWATCHES[theme].map((swatch, index) => (
                  <span key={swatch} className={`flex-1 rounded-md transition-transform duration-300 group-hover:-translate-y-0.5 ${index === 1 ? "mt-2" : index === 2 ? "mt-1" : ""}`} style={{ backgroundColor: swatch }} />
                ))}
              </span>
              <span className="flex items-start gap-2.5">
                <RadioGroupItem id={id} value={theme} aria-label={THEME_LABELS[theme]} className="mt-0.5" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-foreground">{THEME_LABELS[theme]}</span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">{THEME_DESCRIPTIONS[theme]}</span>
                </span>
              </span>
            </Label>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}
