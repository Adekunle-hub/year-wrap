import { cn } from "@/lib/utils";

/**
 * The YearWrapped mark ("unwrapped corner"): a photo card whose top-right
 * corner is folded back, with a play button inside. Same drawing as
 * public/brand/yearwrapped-mark.svg. The card and play follow the theme's
 * primary colours; the gold fold is the brand accent in every theme.
 * Decorative: the link or text around it carries the name.
 */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="132 132 248 248" aria-hidden="true" focusable="false" className={cn("size-7 shrink-0", className)}>
      <path
        d="M132 168 Q132 132 168 132 L300 132 L380 212 L380 344 Q380 380 344 380 L168 380 Q132 380 132 344 Z"
        fill="var(--primary)"
      />
      <path d="M300 132 L300 196 Q300 212 316 212 L380 212 Z" fill="#e8bb76" />
      <path
        d="M226 214 L314 266 L226 318 Z"
        fill="var(--primary-foreground)"
        stroke="var(--primary-foreground)"
        strokeWidth="20"
        strokeLinejoin="round"
      />
    </svg>
  );
}
