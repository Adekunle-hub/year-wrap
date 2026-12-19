import { Film, Loader2 } from "lucide-react";

export function LoadingState({ label }: { label: string }) {
  return (
    <main aria-busy="true" className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-background px-5 text-center">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_40%,rgba(218,174,134,0.15),transparent_55%)]" />
      <section className="relative w-full max-w-md overflow-hidden rounded-3xl border border-border bg-card p-7 shadow-[0_18px_55px_rgba(29,41,35,0.07)] sm:p-9">
        <div aria-hidden="true" className="mx-auto mb-6 grid w-fit grid-cols-4 gap-2 rounded-[10px] bg-[#18392f] p-3">
          {Array.from({ length: 4 }, (_, index) => (
            <span key={index} className={`flex size-9 items-center justify-center rounded-lg border border-white/10 ${index === 1 ? "bg-[#d98a68]" : index === 2 ? "bg-[#718171]" : "bg-white/10"}`}>
              {index === 1 && <Film className="size-4 text-white" strokeWidth={1.7} />}
            </span>
          ))}
        </div>
        <p className="caption-micro mb-2 text-primary">Your story</p>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Setting the scene</h1>
        <p role="status" className="mt-2 inline-flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin text-primary" strokeWidth={1.75} />
          {label}
        </p>
      </section>
    </main>
  );
}
