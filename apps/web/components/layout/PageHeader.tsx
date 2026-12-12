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
    <section className={cn("mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div>
        {eyebrow && <p className="caption-micro mb-2">{eyebrow}</p>}
        <h1 className="font-display text-[clamp(1.5rem,5vw,2.3rem)] font-semibold leading-tight tracking-tight text-foreground">
          {title}
        </h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {action}
    </section>
  );
}
