"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Camera, Film, Layers, Mic, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandMark } from "@/components/shared/BrandMark";
import { ModeCard } from "@/features/start/components/ModeCard";
import { SampleStoryboard } from "./SampleStoryboard";
import { api } from "@/lib/api-client";
import type { ExperienceMode } from "@/lib/types";
import { useJourneyStore } from "@/store/journeyStore";

const MODES: Array<{
  id: ExperienceMode;
  icon: typeof Camera;
  title: string;
  description: string;
}> = [
  {
    id: "camera_roll",
    icon: Camera,
    title: "My Camera Roll",
    description: "Choose photos and videos. No questions required.",
  },
  {
    id: "tell_my_story",
    icon: Sparkles,
    title: "Tell My Story",
    description: "Six short, skippable prompts. Answer by voice or text.",
  },
  {
    id: "full",
    icon: Layers,
    title: "Full Experience",
    description: "Bring your photos and add the stories behind them.",
  },
];

export function Hero() {
  const router = useRouter();
  const { reset } = useJourneyStore();
  const [loading, setLoading] = useState<ExperienceMode | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const targetId = window.location.hash.slice(1);
    if (!targetId) return;

    const frame = window.requestAnimationFrame(() => {
      document.getElementById(targetId)?.scrollIntoView({ behavior: "auto", block: "start" });
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  // With cacheComponents, Next keeps this page alive (hidden) after we
  // navigate to the new session, so its state would survive a trip back:
  // the picked card still "loading" and all three disabled. Effects are torn
  // down when the page is hidden, so clear the pick then. A full-page back
  // navigation restored from the browser's bfcache is covered by pageshow.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setLoading(null);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      setLoading(null);
    };
  }, []);

  const handlePick = async (mode: ExperienceMode) => {
    setLoading(mode);
    setError(null);
    try {
      reset();
      const session = await api.createSession(undefined, mode);
      router.push(mode === "camera_roll" ? `/camera-roll/${session.id}` : `/journey/${session.id}`);
    } catch {
      setError("Couldn't start a session. Check that the backend is running, then try again.");
      setLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/80 bg-card/85 backdrop-blur-sm">
        <nav aria-label="Main navigation" className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <BrandMark />
            <span className="text-[15px] font-semibold tracking-tight">YearWrapped</span>
          </Link>

          <div className="hidden items-center gap-7 sm:flex">
            <a href="#choose" className="text-sm text-muted-foreground transition hover:text-foreground">Choose a path</a>
            <a href="#example" className="text-sm text-muted-foreground transition hover:text-foreground">Sample film</a>
            <Link href="/wall" className="text-sm text-muted-foreground transition hover:text-foreground">The wall</Link>
          </div>

          <Button asChild size="sm">
            <a href="#choose">Create your movie</a>
          </Button>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl px-5 sm:px-8">
        <section
          aria-labelledby="home-title"
          className="relative isolate flex min-h-[calc(100svh-4rem)] flex-col items-center justify-center pb-16 pt-12 text-center sm:pb-20 sm:pt-16"
        >
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 mx-auto h-full max-w-[1100px] bg-[radial-gradient(ellipse_at_50%_34%,rgba(218,174,134,0.18),transparent_68%)]" />
          <p className="caption-micro mb-5">Your 2026, remembered</p>
          <h1 id="home-title" className="max-w-5xl text-balance text-[clamp(2.75rem,7vw,5rem)] font-semibold leading-[1.08] tracking-[-0.055em] text-foreground">
            Your year, <span className="font-serif font-medium italic tracking-[-0.065em] text-[#9a6048]">in one movie.</span>
          </h1>
          <p className="mt-5 max-w-xl text-balance text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8">
            A personal short film made from the photos and videos you choose. Add your own story if you want, or skip straight to the movie.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg">
              <a href="#choose">
                Create your movie
              </a>
            </Button>
            <Button asChild variant="outline" size="lg">
              <a href="#example">See a sample</a>
            </Button>
          </div>

          <p className="mt-5 inline-flex items-center gap-2 text-sm text-muted-foreground">
            <ShieldCheck aria-hidden="true" className="size-4 text-emerald-700" strokeWidth={1.75} />
            Private by default <span aria-hidden="true">·</span> No account required
          </p>

          <ol aria-label="How YearWrapped works" className="mt-11 grid w-full max-w-3xl grid-cols-3 divide-x divide-border overflow-hidden rounded-2xl border border-border bg-card/90 text-left shadow-[0_8px_30px_rgba(35,43,35,0.04)]">
            <li className="flex min-w-0 flex-col items-center gap-2 px-2 py-4 text-center sm:flex-row sm:gap-3 sm:px-5 sm:py-4 sm:text-left">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#f3e7dc] text-[#9c644b]"><Camera aria-hidden="true" className="size-4" /></span>
              <span><span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-foreground sm:text-xs">Choose moments</span><span className="mt-1 hidden text-[11px] leading-4 text-muted-foreground sm:block">You approve every frame.</span></span>
            </li>
            <li className="flex min-w-0 flex-col items-center gap-2 px-2 py-4 text-center sm:flex-row sm:gap-3 sm:px-5 sm:py-4 sm:text-left">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#e5eee6] text-[#3c6a53]"><Mic aria-hidden="true" className="size-4" /></span>
              <span><span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-foreground sm:text-xs">Add your story</span><span className="mt-1 hidden text-[11px] leading-4 text-muted-foreground sm:block">Voice, text, or nothing at all.</span></span>
            </li>
            <li className="flex min-w-0 flex-col items-center gap-2 px-2 py-4 text-center sm:flex-row sm:gap-3 sm:px-5 sm:py-4 sm:text-left">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#ece8f3] text-[#685581]"><Film aria-hidden="true" className="size-4" /></span>
              <span><span className="block text-[10px] font-bold uppercase tracking-[0.08em] text-foreground sm:text-xs">Press play</span><span className="mt-1 hidden text-[11px] leading-4 text-muted-foreground sm:block">Keep a film of your year.</span></span>
            </li>
          </ol>
        </section>

        <section id="choose" aria-labelledby="choose-title" className="mx-auto max-w-3xl scroll-mt-6 pb-20 pt-4 sm:pb-28">
          <div className="mb-6 text-center">
            <p className="caption-micro mb-2">The first cut is yours</p>
            <h2 id="choose-title" className="text-balance text-2xl font-semibold tracking-[-0.04em] text-foreground sm:text-3xl">Choose how you want to start.</h2>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-muted-foreground">A camera roll, your own words, or both. You decide what goes in.</p>
          </div>

          <ul aria-label="Choose a movie-making mode" className="space-y-3">
            {MODES.map((mode) => (
              <li key={mode.id}>
                <ModeCard
                  {...mode}
                  loading={loading === mode.id}
                  disabled={loading !== null}
                  onSelect={handlePick}
                />
              </li>
            ))}
          </ul>

          {error && <p role="alert" className="mx-auto mt-4 max-w-lg text-sm text-destructive">{error}</p>}
          <p className="mt-5 text-center text-xs text-muted-foreground">No account needed. Every prompt is optional.</p>
          <a href="#example" className="mx-auto mt-5 flex w-fit items-center gap-1.5 text-sm font-medium text-foreground underline-offset-4 hover:underline">
            See a sample film
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </a>
        </section>
      </main>

      <SampleStoryboard />

      <footer className="border-t border-border bg-white">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-5 py-6 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <Link href="/" className="font-semibold tracking-tight text-foreground">YearWrapped <span className="font-normal text-muted-foreground">· 2026</span></Link>
          <p className="text-xs text-muted-foreground">Your memories. Your choices. Your movie.</p>
          <Link href="/wall" className="text-sm font-medium text-foreground underline-offset-4 hover:underline">Read notes from others</Link>
          <a href="#choose" className="text-sm font-medium text-foreground underline-offset-4 hover:underline">Create your movie</a>
        </div>
        <div className="border-t border-border/70">
          <p className="mx-auto w-full max-w-7xl px-5 py-4 text-center text-xs text-muted-foreground sm:px-8">
            Created by <span className="font-medium text-foreground">Mujeeb Ishola</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
