import Link from "next/link";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/shared/BrandMark";
import { cn } from "@/lib/utils";

/**
 * The small dark bar that floats at the top of every page, the same one the
 * home page uses. `children` sit on its right (a button, progress, links).
 */
export function SiteBar({
  children,
  label = "Main navigation",
  wide = false,
  hideName = false,
}: {
  children?: ReactNode;
  label?: string;
  wide?: boolean;
  hideName?: boolean;
}) {
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3">
      <nav
        aria-label={label}
        className={cn(
          "pointer-events-auto flex h-[52px] w-full items-center justify-between gap-3 rounded-[4px] bg-[#0d0f12] pl-4 pr-2.5 text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)]",
          wide ? "max-w-[760px]" : "max-w-[460px]"
        )}
      >
        <Link href="/" aria-label="YearWrapped home" className="flex shrink-0 items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <BrandMark className="size-6 [--primary:#ffffff] [--primary-foreground:#0d0f12]" />
          <span className={cn("text-[15px] font-semibold tracking-tight", hideName && "hidden sm:inline")}>YearWrapped</span>
        </Link>
        {children && <div className="flex min-w-0 items-center gap-2 text-white">{children}</div>}
      </nav>
    </header>
  );
}

/** The dark footer used by every inner page. */
export function SiteFoot({ note }: { note: string }) {
  return (
    <footer className="relative z-10 bg-[#0d0f12] text-white">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-5 py-8 text-[13px] sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span className="inline-flex items-center gap-2 font-semibold tracking-tight">
          <BrandMark className="size-5 [--primary:#ffffff] [--primary-foreground:#0d0f12]" />
          YearWrapped <span className="font-normal text-white/50">· 2026</span>
        </span>
        <span className="text-white/60">{note}</span>
        <span className="text-white/60">
          Made by <span className="font-medium text-white">Mujeeb Ishola</span>
        </span>
      </div>
    </footer>
  );
}
