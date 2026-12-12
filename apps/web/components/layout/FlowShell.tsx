import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
import { cn } from "@/lib/utils";

type FlowShellProps = {
  children: ReactNode;
  contentClassName?: string;
  headerAction?: ReactNode;
};

export function FlowShell({ children, contentClassName, headerAction }: FlowShellProps) {
  return (
    <div className="relative isolate flex min-h-screen flex-col bg-background text-foreground">
      <header className="relative z-10 border-b border-border/80 bg-card/85 backdrop-blur-sm">
        <nav aria-label="Main navigation" className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" aria-label="YearWrapped home" className="flex items-center gap-2.5 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <BrandMark />
            <span className="text-sm font-semibold tracking-tight">YearWrapped</span>
          </Link>
          {headerAction}
        </nav>
      </header>

      <main className={cn("relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 py-10 sm:px-8 sm:py-14", contentClassName)}>
        {children}
      </main>

      <footer className="relative z-10 border-t border-border/80 bg-card/65">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-5 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <span className="font-semibold tracking-tight text-foreground">YearWrapped <span className="font-normal text-muted-foreground">· 2026</span></span>
          <span>Your memories stay yours. You choose what makes the movie.</span>
        </div>
        <div className="border-t border-border/70">
          <p className="mx-auto w-full max-w-7xl px-5 py-3 text-center text-xs text-muted-foreground sm:px-8">
            Created by <span className="font-medium text-foreground">Mujeeb Ishola</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
