import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

type PreviewErrorProps = { message: string | null; onRetry: () => void };

export function PreviewError({ message, onRetry }: PreviewErrorProps) {
  return (
    <div className="flex flex-1 items-center justify-center py-8 sm:py-12">
      <Card className="w-full max-w-lg overflow-hidden rounded-3xl bg-card shadow-[0_16px_50px_rgba(29,41,35,0.08)]">
        <div aria-hidden="true" className="relative flex h-36 items-center justify-center overflow-hidden bg-[#0d0f12]">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_120%,rgba(255,255,255,0.12),transparent_55%)]" />
          <span className="relative flex size-14 items-center justify-center rounded-[10px] border border-white/20 bg-white/10 text-[#f0bb82]">
            <AlertCircle className="size-6" strokeWidth={1.65} />
          </span>
        </div>
        <CardContent className="p-6 text-center sm:p-8">
          <p className="caption-micro mb-2 text-primary">A small setback</p>
          <h1 className="text-2xl font-semibold tracking-[-0.04em] text-foreground">The edit paused.</h1>
          <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{message ?? "Something went wrong while making your movie."}</p>
          <Button size="lg" onClick={onRetry} className="mt-6 rounded-[8px]">
            <RotateCcw aria-hidden="true" className="size-4" />
            Try the render again
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
