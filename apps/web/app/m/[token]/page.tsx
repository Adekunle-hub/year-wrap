import { Suspense } from "react";
import { LoadingState } from "@/components/shared/LoadingState";
import PublicMovieClient from "./PublicMovieClient";

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Loading the shared movie…" />}>
      <PublicMovieClient />
    </Suspense>
  );
}
