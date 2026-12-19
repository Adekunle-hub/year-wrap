import type { LucideIcon } from "lucide-react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ExperienceMode } from "@/lib/types";

type ModeCardProps = {
  id: ExperienceMode;
  icon: LucideIcon;
  title: string;
  description: string;
  loading: boolean;
  disabled: boolean;
  onSelect: (mode: ExperienceMode) => void;
};

export function ModeCard({ id, icon: Icon, title, description, loading, disabled, onSelect }: ModeCardProps) {
  const accents = {
    camera_roll: "bg-[#f3e7dc] text-[#9c644b]",
    tell_my_story: "bg-[#e5eee6] text-[#3c6a53]",
    full: "bg-[#ece8f3] text-[#685581]",
  } satisfies Record<ExperienceMode, string>;

  const hints = {
    camera_roll: "START WITH YOUR MEDIA",
    tell_my_story: "START WITH YOUR WORDS",
    full: "BRING BOTH TOGETHER",
  } satisfies Record<ExperienceMode, string>;

  return (
    <Button
      variant="outline"
      size="lg"
      disabled={disabled}
      aria-busy={loading}
      onClick={() => onSelect(id)}
      className="group h-auto min-h-[88px] w-full justify-start rounded-[10px] border-border bg-card px-4 py-4 text-left shadow-[0_1px_2px_rgba(29,41,35,0.03)] transition-[background-color,border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/25 hover:bg-white hover:shadow-[0_10px_25px_rgba(29,41,35,0.07)] sm:px-5"
    >
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-[8px] ${accents[id]}`}>
        <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.7} />
      </span>
      <span className="min-w-0 flex-1 whitespace-normal">
        <span className="block text-[9px] font-bold tracking-[0.12em] text-muted-foreground">{hints[id]}</span>
        <span className="mt-1 block text-sm font-semibold tracking-tight text-foreground">{title}</span>
        <span className="mt-1 block text-xs font-normal leading-relaxed text-muted-foreground">{description}</span>
      </span>
      {loading ? (
        <span role="status" className="shrink-0 text-xs text-muted-foreground">Starting…</span>
      ) : (
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-background transition-colors duration-200 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
          <ArrowRight aria-hidden="true" className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" strokeWidth={1.75} />
        </span>
      )}
    </Button>
  );
}
