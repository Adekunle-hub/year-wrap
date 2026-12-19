"use client";

import { Flag, Loader2, PenLine, Trash2 } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { FlowShell } from "@/components/layout/FlowShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api-client";
import type { WallNote } from "@/lib/types";
import { cn } from "@/lib/utils";

const MAX_MESSAGE = 280;
// 12 splits evenly into 1, 2, 3 and 4 columns.
const PAGE_SIZE = 12;
// Paper tints, distinct enough to read as separate notes on the cream page.
const PAPER = ["#fbf1dc", "#e7f0e4", "#f6e4dc", "#e6ebf4", "#ffffff"];
const TILT = ["-rotate-[0.6deg]", "rotate-[0.5deg]", "rotate-0", "-rotate-[0.3deg]", "rotate-[0.7deg]"];

function timeAgo(iso: string): string {
  // The API stores UTC; SQLite returns it without an offset, so pin it to UTC.
  const then = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(iso) ? iso : `${iso}Z`).getTime();
  const seconds = Math.round((then - Date.now()) / 1000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31_536_000],
    ["month", 2_592_000],
    ["week", 604_800],
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return rtf.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

type WallClientProps = { initialName: string; sessionId: string | null };

export function WallClient({ initialName, sessionId }: WallClientProps) {
  const nameId = useId();
  const messageId = useId();
  const errorId = useId();
  const [name, setName] = useState(initialName);
  const [message, setMessage] = useState("");
  const [posting, setPosting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [notes, setNotes] = useState<WallNote[]>([]);
  const [nextBefore, setNextBefore] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .listWallNotes(null, PAGE_SIZE)
      .then((page) => {
        if (cancelled) return;
        setNotes(page.notes);
        setNextBefore(page.next_before);
      })
      .catch(() => !cancelled && setLoadError(true))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  const loadMore = async () => {
    if (!nextBefore) return;
    setLoadingMore(true);
    try {
      const page = await api.listWallNotes(nextBefore, PAGE_SIZE);
      setNotes((current) => [...current, ...page.notes.filter((n) => !current.some((c) => c.id === n.id))]);
      setNextBefore(page.next_before);
    } catch {
      toast.error("We couldn't load more notes. Please try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return setFormError("Add your first name.");
    if (message.trim().length < 3) return setFormError("Write a few more words.");
    setPosting(true);
    setFormError(null);
    try {
      const note = await api.postWallNote(name.trim(), message.trim(), sessionId);
      setNotes((current) => [note, ...current]);
      setMessage("");
      toast.success("Your note is on the wall.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "We couldn't post your note. Please try again.");
    } finally {
      setPosting(false);
    }
  };

  const removeLocally = (id: string) => setNotes((current) => current.filter((n) => n.id !== id));

  const remaining = MAX_MESSAGE - message.length;

  return (
    <FlowShell contentClassName="max-w-none px-2 sm:px-8">
      <section className="mx-auto max-w-2xl text-center">
        <p className="caption-micro mb-3">The wall</p>
        <h1 className="font-display text-[clamp(1.9rem,6vw,3rem)] font-semibold leading-[1.05] tracking-tight text-foreground">
          Notes for <span className="font-normal text-foreground/45">whoever&apos;s next.</span>
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
          Short words from people who looked back on their year. Read a few, then leave one for the next person.
        </p>
      </section>

      <form
        onSubmit={submit}
        noValidate
        className="mx-auto mt-9 w-full max-w-2xl rounded-[10px] border border-border bg-card p-5 shadow-[0_10px_40px_rgba(17,24,39,0.06)] sm:p-6"
        aria-labelledby={`${messageId}-title`}
      >
        <h2 id={`${messageId}-title`} className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <PenLine aria-hidden="true" className="size-4 text-foreground" />
          Leave a note
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-[minmax(0,11rem)_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor={nameId}>First name</Label>
            <Input
              id={nameId}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              autoComplete="given-name"
              placeholder="Maya"
              aria-invalid={formError === "Add your first name." || undefined}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={messageId}>Your note</Label>
            <Textarea
              id={messageId}
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, MAX_MESSAGE))}
              maxLength={MAX_MESSAGE}
              rows={3}
              placeholder="What would you tell someone looking back on a hard year?"
              aria-describedby={formError ? errorId : `${messageId}-count`}
              aria-invalid={Boolean(formError && formError !== "Add your first name.") || undefined}
              className="min-h-28 resize-none text-[15px] leading-relaxed"
            />
          </div>
        </div>
        {formError && (
          <p id={errorId} role="alert" className="mt-3 text-sm text-destructive">
            {formError}
          </p>
        )}
        <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-5 text-muted-foreground">
            Only your first name and note are shown. Leave out links and contact details.
          </p>
          <div className="flex items-center justify-end gap-3">
            <span id={`${messageId}-count`} className={cn("text-xs tabular-nums", remaining < 30 ? "text-foreground" : "text-muted-foreground")}>
              {remaining}
              <span className="sr-only"> characters left</span>
            </span>
            <Button type="submit" disabled={posting} className="rounded-[8px]">
              {posting && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              Pin it to the wall
            </Button>
          </div>
        </div>
      </form>

      <section aria-labelledby="wall-notes-title" className="mt-12">
        <h2 id="wall-notes-title" className="sr-only">
          Notes on the wall
        </h2>

        {loading && (
          <div className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4" aria-busy="true" aria-label="Loading notes">
            {Array.from({ length: 8 }, (_, i) => i).map((i) => (
              <div key={i} style={{ backgroundColor: PAPER[i % PAPER.length] }} className="mb-4 break-inside-avoid animate-pulse rounded-[10px] border border-border/70 p-5">
                <div className="h-3 w-11/12 rounded bg-black/5" />
                <div className="mt-2.5 h-3 w-4/5 rounded bg-black/5" />
                <div className="mt-2.5 h-3 w-2/3 rounded bg-black/5" />
                <div className="mt-5 h-3 w-20 rounded bg-black/5" />
              </div>
            ))}
          </div>
        )}

        {!loading && loadError && (
          <p className="text-center text-sm text-muted-foreground">We couldn&apos;t load the wall right now. Refresh to try again.</p>
        )}

        {!loading && !loadError && notes.length === 0 && (
          <div className="mx-auto max-w-sm rounded-[10px] border border-dashed border-border px-6 py-10 text-center">
            <p className="font-serif text-xl italic text-foreground">The wall is empty.</p>
            <p className="mt-2 text-sm text-muted-foreground">Be the first to leave a note for someone else.</p>
          </div>
        )}

        {notes.length > 0 && (
          <ul className="columns-1 gap-4 sm:columns-2 lg:columns-3 xl:columns-4">
            {notes.map((note, i) => (
              <WallNoteCard key={note.id} note={note} index={i} onGone={() => removeLocally(note.id)} />
            ))}
          </ul>
        )}

        {nextBefore && !loading && (
          <div className="mt-6 flex justify-center">
            <Button variant="outline" onClick={loadMore} disabled={loadingMore} className="rounded-[8px]">
              {loadingMore && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
              Show older notes
            </Button>
          </div>
        )}
      </section>
    </FlowShell>
  );
}

function WallNoteCard({ note, index, onGone }: { note: WallNote; index: number; onGone: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const act = async () => {
    setBusy(true);
    try {
      if (note.mine) {
        await api.deleteWallNote(note.id);
        toast.success("Your note was deleted.");
      } else {
        await api.reportWallNote(note.id);
        toast.success("Thanks for flagging it. It's hidden for you, and notes flagged by several people come down.");
      }
      onGone();
    } catch {
      toast.error(note.mine ? "We couldn't delete your note. Please try again." : "We couldn't send your report. Please try again.");
      setBusy(false);
    }
  };

  return (
    <li
      style={{ backgroundColor: PAPER[index % PAPER.length] }}
      className={cn(
        "group mb-4 break-inside-avoid rounded-[10px] border border-black/[0.06] p-5 shadow-[0_6px_24px_rgba(17,24,39,0.05)] transition-transform duration-200 hover:rotate-0 motion-reduce:transform-none",
        TILT[index % TILT.length]
      )}
    >
      <p className="whitespace-pre-line text-[15px] leading-relaxed text-foreground">{note.message}</p>
      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="min-w-0">
          <span className="text-[12px] font-semibold text-foreground">{note.first_name}</span>
          {note.mine && <span className="ml-2 rounded-full bg-white/70 px-2 py-0.5 text-[11px] font-medium text-muted-foreground">You</span>}
          <span className="block text-xs text-muted-foreground">{timeAgo(note.created_at)}</span>
        </p>
        {confirming ? (
          <span className="flex shrink-0 items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => setConfirming(false)} disabled={busy} className="h-8 px-2 text-xs">
              Cancel
            </Button>
            <Button variant="outline" size="sm" onClick={act} disabled={busy} className="h-8 bg-white/70 px-2.5 text-xs">
              {busy && <Loader2 aria-hidden="true" className="size-3 animate-spin" />}
              {note.mine ? "Delete it" : "Report it"}
            </Button>
          </span>
        ) : (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setConfirming(true)}
            aria-label={note.mine ? "Delete your note" : `Report ${note.first_name}'s note`}
            title={note.mine ? "Delete your note" : "Report this note"}
            className="size-9 shrink-0 rounded-full text-muted-foreground/60 hover:bg-white/60 hover:text-foreground"
          >
            {note.mine ? <Trash2 aria-hidden="true" className="size-3.5" /> : <Flag aria-hidden="true" className="size-3.5" />}
          </Button>
        )}
      </div>
    </li>
  );
}
