const STEPS = ["Add moments", "Choose keepers", "Set the mood"];

export function CameraRollProgress({ currentStep }: { currentStep: 1 | 2 | 3 }) {
  const progress = ((currentStep - 1) / (STEPS.length - 1)) * 100;

  return (
    <div className="mb-8">
      <div
        role="progressbar"
        aria-label="Camera roll setup progress"
        aria-valuemin={1}
        aria-valuemax={STEPS.length}
        aria-valuenow={currentStep}
        aria-valuetext={`Step ${currentStep} of ${STEPS.length}: ${STEPS[currentStep - 1]}`}
        className="mb-3 h-1.5 overflow-hidden rounded-full bg-secondary"
      >
        <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${progress}%` }} />
      </div>
      <ol aria-label="Camera roll steps" className="grid grid-cols-3 gap-2">
        {STEPS.map((step, index) => {
          const stepNumber = index + 1;
          const active = stepNumber === currentStep;
          const complete = stepNumber < currentStep;

          return (
            <li key={step} aria-current={active ? "step" : undefined} className={`flex items-center gap-2 text-[11px] sm:text-xs ${active ? "font-semibold text-foreground" : complete ? "text-primary" : "text-muted-foreground"}`}>
              <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] tabular-nums ${active ? "border-primary bg-primary text-primary-foreground" : complete ? "border-primary/30 bg-primary/10 text-primary" : "border-border bg-card"}`}>
                {String(stepNumber).padStart(2, "0")}
              </span>
              <span className="truncate">{step}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
