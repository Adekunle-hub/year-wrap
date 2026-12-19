import type { ReactNode } from "react";
import { SiteBar, SiteFoot } from "@/components/layout/SiteBar";
import { cn } from "@/lib/utils";

type FlowShellProps = {
  children: ReactNode;
  contentClassName?: string;
  headerAction?: ReactNode;
};

export function FlowShell({ children, contentClassName, headerAction }: FlowShellProps) {
  return (
    <div className="relative isolate flex min-h-screen flex-col bg-background text-foreground">
      <SiteBar>{headerAction}</SiteBar>

      <main className={cn("relative z-10 mx-auto flex w-full max-w-7xl flex-1 flex-col px-5 pb-16 pt-28 sm:px-8 sm:pt-32", contentClassName)}>
        {children}
      </main>

      <SiteFoot note="Your memories stay yours. You choose what makes the movie." />
    </div>
  );
}
