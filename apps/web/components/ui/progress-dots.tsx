"use client";

export function ProgressDots({ total, current }: { total: number; current: number }) {
  return (
    <div
      className="flex items-center gap-1.5"
      role="progressbar"
      aria-label="Story progress"
      aria-valuemin={1}
      aria-valuemax={total}
      aria-valuenow={current + 1}
      aria-valuetext={`Chapter ${current + 1} of ${total}`}
    >
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className="h-[3px] rounded-[1px] transition-all duration-300"
          style={{
            width: i === current ? 22 : 8,
            background: i <= current ? "currentColor" : "color-mix(in srgb, currentColor 25%, transparent)",
          }}
        />
      ))}
    </div>
  );
}
