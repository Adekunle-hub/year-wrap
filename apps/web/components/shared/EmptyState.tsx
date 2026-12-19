import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type EmptyStateProps = {
  icon?: LucideIcon;
  title: string;
  headingLevel?: 1 | 2 | 3;
  description?: string;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ icon: Icon, title, headingLevel = 2, description, action, className }: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  const headingClass = headingLevel === 1 ? "text-2xl tracking-[-0.04em] sm:text-3xl" : headingLevel === 2 ? "text-lg tracking-tight" : "text-base";

  return (
    <section className={cn("relative flex flex-col items-center overflow-hidden rounded-3xl border border-border bg-card px-7 py-10 text-center shadow-[0_16px_48px_rgba(29,41,35,0.06)] sm:px-9 sm:py-12", className)}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_at_50%_0%,rgba(217,138,104,0.12),transparent_72%)]" />
      {Icon && <span className="relative mb-5 flex size-12 items-center justify-center rounded-[10px] bg-secondary text-primary"><Icon aria-hidden="true" className="size-5" strokeWidth={1.75} /></span>}
      <Heading className={cn("relative font-semibold text-foreground", headingClass)}>{title}</Heading>
      {description && <p className="relative mt-2 max-w-md text-sm leading-6 text-muted-foreground">{description}</p>}
      {action && <div className="relative mt-6">{action}</div>}
    </section>
  );
}
