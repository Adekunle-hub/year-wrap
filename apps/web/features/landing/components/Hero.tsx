"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { movieDisplay, movieSans, movieSerif } from "@/app/fonts/movie";
import { api } from "@/lib/api-client";
import type { ExperienceMode } from "@/lib/types";
import { useJourneyStore } from "@/store/journeyStore";
import { cubeSans, cubeSerif } from "../fonts";
import { SampleStoryboard } from "./SampleStoryboard";
import { Cta, Faq, Hero as HeroSection, ModeStack, Nav, SiteFooter, Story } from "./Sections";

export function LandingPage() {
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
    <div className={`theme-cube ${cubeSans.variable} ${cubeSerif.variable} ${movieDisplay.variable} ${movieSerif.variable} ${movieSans.variable} relative min-h-screen overflow-x-clip`}>
      <Nav />
      <main>
        <HeroSection />
        <Story />
        <ModeStack loading={loading} error={error} onSelect={handlePick} />
        <SampleStoryboard />
        <Faq />
        <Cta />
      </main>
      <SiteFooter />
    </div>
  );
}

export { LandingPage as Hero };
