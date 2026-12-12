"use client";

import { Toaster as SonnerToaster, type ToasterProps } from "sonner";

export function Toaster(props: ToasterProps) {
  return <SonnerToaster theme="dark" position="bottom-center" toastOptions={{ classNames: { toast: "!border-border !bg-card !text-card-foreground", description: "!text-muted-foreground" } }} {...props} />;
}
