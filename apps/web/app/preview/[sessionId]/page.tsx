import { Suspense } from "react";
import { LoadingState } from "@/components/shared/LoadingState";
import PreviewClient from "./PreviewClient";

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Preparing your movie…" />}>
      <PreviewClient />
    </Suspense>
  );
}
