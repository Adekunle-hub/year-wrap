"use client";

import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { SiteBar, SiteFoot } from "@/components/layout/SiteBar";
import { ProgressDots } from "@/components/ui/progress-dots";
import { Button } from "@/components/ui/button";

export function ChapterShell({
  step,
  totalSteps,
  eyebrow,
  title,
  subtitle,
  children,
  onBack,
  onSkip,
  onContinue,
  continueLabel = "Continue",
  continueDisabled = false,
  continueLoading = false,
}: {
  step: number;
  totalSteps: number;
  eyebrow: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  onBack?: () => void;
  onSkip?: () => void;
  onContinue: () => void;
  continueLabel?: string;
  continueDisabled?: boolean;
  continueLoading?: boolean;
}) {

  return (
    <div className="relative isolate flex min-h-screen flex-col bg-background text-foreground">
      <SiteBar label="Story progress" wide hideName>
        <span className="hidden text-[10px] font-semibold uppercase tracking-[0.1em] text-white/60 sm:inline">Your story</span>
        <ProgressDots total={totalSteps} current={step} />
        <span className="font-mono text-[11px] tabular-nums text-white/70">{String(step + 1).padStart(2, "0")}<span className="px-0.5 text-white/30">/</span>{String(totalSteps).padStart(2, "0")}</span>
        {onSkip && (
          <button type="button" onClick={onSkip} className="ml-1 h-9 rounded-[3px] px-2.5 text-xs font-semibold text-white/80 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            Skip chapter
          </button>
        )}
      </SiteBar>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 pb-14 pt-28 sm:px-8 sm:pt-32">
        <form
          className="flex flex-1 flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            void onContinue();
          }}
        >
          {onBack && (
            <Button type="button" variant="ghost" size="sm" onClick={onBack} className="mb-4 -ml-2 w-fit px-2 text-xs text-muted-foreground">
              <ChevronLeft aria-hidden="true" className="size-4" /> Previous chapter
            </Button>
          )}

          <div className="mb-7">
            <div className="mb-4 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground"><span aria-hidden="true">✦</span>{eyebrow}</div>
            <h1 className="text-balance text-[clamp(2.2rem,5.4vw,3.8rem)] font-normal leading-[1.04] tracking-[-0.04em] text-foreground">
              {title}
            </h1>
            {subtitle && <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">{subtitle}</p>}
          </div>

          <div className="rounded-[8px] border border-border bg-card p-5 sm:p-8">{children}</div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-center text-xs text-muted-foreground sm:order-1 sm:text-left">Skip anything that doesn’t feel right.</p>
            <Button
              variant="primary"
              size="lg"
              type="submit"
              disabled={continueDisabled || continueLoading}
              className="order-1 w-full sm:order-2 sm:w-auto sm:min-w-[220px]"
            >
              {continueLoading ? "Saving…" : continueLabel}
            </Button>
          </div>
        </form>
      </main>

      <SiteFoot note="Your story is yours to share, skip, or keep private." />
    </div>
  );
}
