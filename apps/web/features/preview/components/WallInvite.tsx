"use client";

import { ArrowRight, PenLine } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api-client";

/** After the movie: an invitation to leave a note on /wall for whoever makes theirs next. */
export function WallInvite({ sessionId }: { sessionId: string }) {
  const [firstName, setFirstName] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getSession(sessionId)
      .then((session) => !cancelled && setFirstName(session.first_name))
      .catch(() => undefined); // the link still works without a prefilled name
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const params = new URLSearchParams({ session: sessionId });
  if (firstName) params.set("name", firstName);

  return (
    <Link
      href={`/wall?${params.toString()}`}
      className="group mt-8 flex w-full max-w-md items-center gap-4 rounded-[10px] border border-border bg-[#fbf4e8] p-4 text-left transition hover:border-[#9a6048]/40 hover:shadow-[0_8px_28px_rgba(17,24,39,0.07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-[8px] bg-white text-[#9a6048] shadow-sm">
        <PenLine className="size-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold text-foreground">Leave a note for whoever&apos;s next</span>
        <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">One line of encouragement on the wall, signed with your first name.</span>
      </span>
      <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </Link>
  );
}
