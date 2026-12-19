"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import Link from "next/link";
import { FlowShell } from "@/components/layout/FlowShell";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { MovieWithSoundtrack } from "@/components/shared/MovieWithSoundtrack";
import { api, resolveApiUrl } from "@/lib/api-client";
import type { Soundtrack } from "@/lib/types";
import { THEME_LABELS, type ThemeId } from "@/lib/theme";
import { Film, Loader2 } from "lucide-react";

export default function PublicMoviePage() {
  const { token } = useParams<{ token: string }>();
  return <PublicMovie key={token} token={token} />;
}

function PublicMovie({ token }: { token: string }) {
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [firstName, setFirstName] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeId | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [soundtrack, setSoundtrack] = useState<Soundtrack | null>(null);

  useEffect(() => {
    api
      .getPublicMovie(token)
      .then((movie) => {
        setFirstName(movie.first_name);
        setTheme((movie.theme as ThemeId) ?? null);
        setDownloadUrl(movie.download_url ? resolveApiUrl(movie.download_url) : null);
        setSoundtrack(movie.soundtrack ?? null);
        setState("ready");
      })
      .catch(() => setState("unavailable"));
  }, [token]);

  return (
    <FlowShell contentClassName="max-w-3xl items-center justify-center text-center">
        {state === "loading" && (
          <div className="flex flex-col items-center py-12">
            <h1 className="sr-only">Loading movie…</h1>
            <span className="mb-4 flex size-12 items-center justify-center rounded-[10px] bg-primary/10 text-primary"><Loader2 aria-hidden="true" className="size-5 animate-spin" /></span>
            <p role="status" className="text-sm font-medium text-foreground">Opening your movie…</p>
            <p className="mt-1 text-xs text-muted-foreground">Just a moment while the film comes together.</p>
          </div>
        )}

        {state === "unavailable" && (
          <EmptyState
            headingLevel={1}
            title="This movie is no longer available."
            description="The link may have been revoked or expired."
            action={<Button asChild size="lg"><Link href="/">Make Your Own</Link></Button>}
            className="w-full max-w-md bg-card/80"
          />
        )}

        {state === "ready" && (
          <section className="flex w-full flex-col items-center py-4 sm:py-8">
            <p className="caption-micro mb-3 text-primary">{theme ? THEME_LABELS[theme] : "YearWrapped"} <span className="mx-1.5 text-border">·</span> A short film</p>
            <h1 className="font-display text-balance text-3xl font-semibold tracking-[-0.045em] text-foreground sm:text-4xl">
              {firstName ? `${firstName}'s year, wrapped.` : "A year, wrapped."}
            </h1>
            <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">Press play and take a few minutes with the moments that made the year.</p>

            {downloadUrl ? (
              <MovieWithSoundtrack src={downloadUrl} soundtrack={soundtrack} ariaLabel="Shared YearWrapped movie" maxWidthClass="max-w-[300px]" />
            ) : (
              <div className="mt-8 flex min-h-52 w-full max-w-sm flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card px-6 text-center">
                <Film aria-hidden="true" className="mb-3 size-6 text-muted-foreground" />
                <p className="text-sm font-medium text-foreground">No video is attached to this share yet.</p>
              </div>
            )}

            <Button asChild variant="outline" size="lg" className="mt-7 rounded-[8px] bg-card">
              <Link href="/">Make a film of your year</Link>
            </Button>
            <p className="mt-4 text-xs text-muted-foreground">Made with YearWrapped</p>
          </section>
        )}
    </FlowShell>
  );
}
