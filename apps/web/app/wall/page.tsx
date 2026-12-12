import type { Metadata } from "next";
import { Suspense } from "react";
import { WallClient } from "./WallClient";

export const metadata: Metadata = {
  title: "The wall",
  description: "Short notes from people who made their YearWrapped movie, left for whoever comes next.",
};

type SearchParams = Promise<{ name?: string | string[]; session?: string | string[] }>;

export default function WallPage({ searchParams }: { searchParams: SearchParams }) {
  // Reading searchParams is request-time data, so it sits behind Suspense
  // (Next 16 otherwise blocks prerendering the page).
  return (
    <Suspense fallback={null}>
      <WallWithParams searchParams={searchParams} />
    </Suspense>
  );
}

async function WallWithParams({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const first = (value?: string | string[]) => (Array.isArray(value) ? value[0] : value) ?? "";
  // Linked from a finished movie as /wall?name=Maya&session=<id>, so the form is prefilled.
  return <WallClient initialName={first(params.name).slice(0, 40)} sessionId={first(params.session) || null} />;
}
