"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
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
      <header className="border-b border-border/80 bg-card/80 backdrop-blur-sm">
        <nav aria-label="Story progress" className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link href="/" aria-label="YearWrapped home" className="flex shrink-0 items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <BrandMark />
            <span className="hidden text-sm font-semibold tracking-tight sm:inline">YearWrapped</span>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground sm:inline">Your story</span>
            <ProgressDots total={totalSteps} current={step} />
            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">{String(step + 1).padStart(2, "0")}<span className="px-0.5 text-border">/</span>{String(totalSteps).padStart(2, "0")}</span>
          </div>

          {onSkip ? (
            <Button variant="ghost" size="sm" onClick={onSkip} className="h-9 shrink-0 px-2 text-xs text-muted-foreground sm:px-3">Skip chapter</Button>
          ) : <span aria-hidden="true" className="w-[82px] shrink-0" />}
        </nav>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 pb-10 pt-8 sm:px-8 sm:pt-12">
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
            <div className="caption-micro mb-3 text-primary">{eyebrow}</div>
            <h1 className="font-display text-balance text-[clamp(2rem,5vw,3rem)] font-semibold leading-[1.08] tracking-[-0.045em] text-foreground">
              {title}
            </h1>
            {subtitle && <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">{subtitle}</p>}
          </div>

          <div className="rounded-2xl border border-border bg-card p-5 shadow-[0_12px_36px_rgba(35,43,35,0.05)] sm:p-8">{children}</div>

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="order-2 text-center text-xs text-muted-foreground sm:order-1 sm:text-left">Skip anything that doesn’t feel right.</p>
            <Button
              variant="primary"
              size="lg"
              type="submit"
              disabled={continueDisabled || continueLoading}
              className="order-1 w-full rounded-xl shadow-sm transition-transform duration-200 hover:-translate-y-0.5 sm:order-2 sm:w-auto sm:min-w-[220px]"
            >
              {continueLoading ? "Saving…" : continueLabel}
            </Button>
          </div>
        </form>
      </main>

      <footer className="border-t border-border/80 bg-card/65">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-5 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="font-semibold tracking-tight text-foreground">YearWrapped <span className="font-normal text-muted-foreground">· 2026</span></span>
          <span>Your story is yours to share, skip, or keep private.</span>
        </div>
      </footer>
    </div>
  );
}
