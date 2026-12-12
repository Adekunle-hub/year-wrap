import { Suspense } from "react";
import { LoadingState } from "@/components/shared/LoadingState";
import CameraRollClient from "./CameraRollClient";

export default function Page() {
  return (
    <Suspense fallback={<LoadingState label="Loading your camera roll…" />}>
      <CameraRollClient />
    </Suspense>
  );
}
