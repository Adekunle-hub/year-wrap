"use client";

import { ArrowRight, MessageSquareQuote } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/lib/api-client";
import { getWatchedRender } from "@/lib/renderWatch";
import type { WallNote } from "@/lib/types";

const ASKED_KEY = "yearwrapped.wall-asked";

/**
 * While the movie renders: "read the wall while you wait?", asked once in a
 * popup, then kept as a small card. Only when the wall has notes;
 * RenderWatcher brings them back when the movie is done.
 */
export function WallWhileYouWait() {
  const router = useRouter();
  const [note, setNote] = useState<WallNote | null>(null);
  const [askOpen, setAskOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    api
      .listWallNotes(null, 6, controller.signal)
      .then((page) => {
        if (controller.signal.aborted || page.notes.length === 0) return;
        // A short one reads best in a small card.
        const short = page.notes.filter((n) => n.message.length <= 140);
        const pool = short.length ? short : page.notes;
        setNote(pool[Math.floor(Math.random() * pool.length)]);
        // Ask once per movie, not again when they come back from the wall.
        const jobId = getWatchedRender()?.jobId ?? "";
        try {
          if (sessionStorage.getItem(ASKED_KEY) !== jobId) {
            sessionStorage.setItem(ASKED_KEY, jobId);
            setAskOpen(true);
          }
        } catch {
          /* storage blocked: the card below still invites them */
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, []);

  if (!note) return null;

  return (
    <div className="mt-4 border-t border-border pt-4">
      <Dialog open={askOpen} onOpenChange={setAskOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <p className="caption-micro text-primary">While you wait</p>
            <DialogTitle className="font-display text-2xl tracking-[-0.03em]">Explore the wall?</DialogTitle>
            <DialogDescription>
              You can watch your movie on this page right now. The video file to save and share takes a minute or two. Meanwhile, read what this year taught other people. We&apos;ll tell you the moment the file is ready.
            </DialogDescription>
          </DialogHeader>
          <figure className="rounded-[8px] bg-muted/60 px-4 py-3">
            <blockquote className="line-clamp-4 text-sm leading-6 text-foreground">&ldquo;{note.message}&rdquo;</blockquote>
            <figcaption className="mt-1 text-xs text-muted-foreground">{note.first_name}</figcaption>
          </figure>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setAskOpen(false)}>
              Watch my movie
            </Button>
            <Button onClick={() => router.push("/wall")}>
              Explore the wall
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
        <MessageSquareQuote aria-hidden="true" className="size-3.5 text-primary" />
        Explore the wall while you wait?
      </p>
      <figure className="mt-2 rounded-[8px] bg-muted/60 px-3.5 py-3">
        <blockquote className="line-clamp-3 text-sm leading-6 text-foreground">&ldquo;{note.message}&rdquo;</blockquote>
        <figcaption className="mt-1 text-[11px] text-muted-foreground">{note.first_name}</figcaption>
      </figure>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        Notes from people about what this year taught them. We&apos;ll tell you the moment your video file is ready.
      </p>
      <Link
        href="/wall"
        className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Explore the wall
        <ArrowRight aria-hidden="true" className="size-3.5" />
      </Link>
    </div>
  );
}
