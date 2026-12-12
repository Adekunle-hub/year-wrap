"use client";

import { useParams, useRouter } from "next/navigation";
import { startNewMovie } from "@/lib/renderWatch";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChapterOpening } from "@/features/journey/components/ChapterOpening";
import { ChapterEmojis } from "@/features/journey/components/ChapterEmojis";
import { ChapterCameraRoll } from "@/features/journey/components/ChapterCameraRoll";
import { ChapterPlotTwist } from "@/features/journey/components/ChapterPlotTwist";
import { ChapterRealMoments } from "@/features/journey/components/ChapterRealMoments";
import { ChapterNextChapter } from "@/features/journey/components/ChapterNextChapter";
import { api } from "@/lib/api-client";
import type { ExperienceMode } from "@/lib/types";
import { useJourneyStore } from "@/store/journeyStore";
import { FlowShell } from "@/components/layout/FlowShell";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";

const TOTAL_CHAPTERS = 6;

export default function JourneyPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const router = useRouter();
  const { chapterIndex, setChapterIndex, setSessionId } = useJourneyStore();
  const [sessionResult, setSessionResult] = useState<
    | { sessionId: string; experienceMode: ExperienceMode; error?: never }
    | { sessionId: string; experienceMode?: never; error: string }
    | null
  >(null);

  useEffect(() => {
    let cancelled = false;
    setSessionId(sessionId);
    void api
      .getSession(sessionId)
      .then((session) => {
        if (!cancelled) setSessionResult({ sessionId, experienceMode: session.experience_mode });
      })
      .catch(() => {
        if (!cancelled) setSessionResult({ sessionId, error: "We couldn't find that session. It may have expired." });
      });
    return () => {
      cancelled = true;
    };
  }, [sessionId, setSessionId]);

  const sessionMatchesRoute = sessionResult?.sessionId === sessionId;
  const experienceMode = sessionMatchesRoute ? sessionResult.experienceMode ?? null : null;
  const error = sessionMatchesRoute ? sessionResult.error ?? null : null;

  // Chapter one shows straight away; the experience mode (only needed after
  // the last chapter) loads in the background.
  const goNext = async () => {
    if (chapterIndex >= TOTAL_CHAPTERS - 1) {
      const mode = experienceMode ?? (await api.getSession(sessionId).then((s) => s.experience_mode).catch(() => null));
      if (mode === "full") {
        router.push(`/camera-roll/${sessionId}`);
      } else {
        startNewMovie(sessionId);
        router.push(`/preview/${sessionId}`);
      }
      return;
    }
    setChapterIndex(chapterIndex + 1);
  };

  const goBack = () => {
    if (chapterIndex > 0) setChapterIndex(chapterIndex - 1);
  };

  if (error) {
    return (
      <FlowShell contentClassName="items-center justify-center text-center">
        <EmptyState
          headingLevel={1}
          title="We couldn't find that story."
          description={error}
          action={<Button asChild><Link href="/start">Start over</Link></Button>}
          className="w-full max-w-md bg-card/80"
        />
      </FlowShell>
    );
  }

  const back = chapterIndex > 0 ? goBack : undefined;

  switch (chapterIndex) {
    case 0:
      return <ChapterOpening sessionId={sessionId} onDone={goNext} />;
    case 1:
      return <ChapterEmojis sessionId={sessionId} onDone={goNext} onBack={back} />;
    case 2:
      return <ChapterCameraRoll sessionId={sessionId} onDone={goNext} onBack={back} />;
    case 3:
      return <ChapterPlotTwist sessionId={sessionId} onDone={goNext} onBack={back} />;
    case 4:
      return <ChapterRealMoments sessionId={sessionId} onDone={goNext} onBack={back} />;
    case 5:
      return (
        <ChapterNextChapter
          sessionId={sessionId}
          finishLabel={experienceMode === "full" ? "Continue to Camera Roll" : "Create My Movie"}
          showSoundtrack={experienceMode !== "full"}
          onDone={goNext}
          onBack={back}
        />
      );
    default:
      return null;
  }
}
