import { Suspense } from "react";
import { LoadingState } from "@/components/shared/LoadingState";
import JourneyClient from "./JourneyClient";

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Loading your story…" />}>
      <JourneyClient />
    </Suspense>
  );
}
