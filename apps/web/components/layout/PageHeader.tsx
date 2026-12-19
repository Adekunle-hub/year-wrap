import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
};

export function PageHeader({ eyebrow, title, description, action, className = "" }: PageHeaderProps) {
  return (
    <section className={cn("mb-10 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div>
        {eyebrow && (
          <p className="mb-4 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-foreground">
            <span aria-hidden="true">✦</span>
            {eyebrow}
          </p>
        )}
        <h1 className="text-balance text-[clamp(2.2rem,5.2vw,4rem)] font-normal leading-[1.02] tracking-[-0.04em] text-foreground">{title}</h1>
        {description && <p className="mt-4 max-w-2xl text-[15px] leading-6 text-muted-foreground sm:text-base">{description}</p>}
      </div>
      {action}
    </section>
  );
}
