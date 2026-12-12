import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type DataListRowProps = {
  title: string;
  description?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  className?: string;
};

export function DataListRow({ title, description, leading, trailing, className }: DataListRowProps) {
  return (
    <li className={cn("flex items-start gap-3 py-2.5", className)}>
      {leading && <span className="shrink-0 text-xs text-muted-foreground">{leading}</span>}
      <div className="min-w-0 flex-1">
        <p className="text-sm text-foreground">{title}</p>
        {description && <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {trailing}
    </li>
  );
}
