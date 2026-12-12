import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { Suspense } from "react";
import { RenderWatcher } from "@/components/shared/RenderWatcher";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  title: {
    default: "YearWrapped — Your year, as a movie",
    template: "%s · YearWrapped",
  },
  description: "Turn your year of photos, videos and voice notes into a short cinematic movie.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${manrope.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        {children}
        {/* Reads the URL: streams in after the page, never blocks it. */}
        <Suspense fallback={null}>
          <RenderWatcher />
        </Suspense>
        <Toaster />
      </body>
    </html>
  );
}
