import { loadFont } from "@remotion/fonts";
import { staticFile, useVideoConfig } from "remotion";
import type { ThemeId } from "../types";

/*
 * Fonts are bundled locally (public/fonts, SIL OFL licensed, copied from
 * @fontsource) so renders never depend on a network font CDN. loadFont()
 * blocks rendering until each face is ready.
 */
const FACES = [
  { family: "Anton", file: "anton-latin-400-normal.woff2", weight: "400", style: "normal" },
  { family: "Instrument Serif", file: "instrument-serif-latin-400-normal.woff2", weight: "400", style: "normal" },
  { family: "Instrument Serif", file: "instrument-serif-latin-400-italic.woff2", weight: "400", style: "italic" },
  { family: "Space Grotesk", file: "space-grotesk-latin-500-normal.woff2", weight: "500", style: "normal" },
  { family: "Space Grotesk", file: "space-grotesk-latin-700-normal.woff2", weight: "700", style: "normal" },
] as const;

for (const face of FACES) {
  void loadFont({ family: face.family, url: staticFile(`fonts/${face.file}`), weight: face.weight, style: face.style });
}

export const DISPLAY = "Anton, Impact, 'Arial Narrow', sans-serif";
export const SERIF = "'Instrument Serif', Georgia, serif";
export const SANS = "'Space Grotesk', Arial, sans-serif";

export interface Pop {
  bg: string;
  bg2: string;
  accent: string;
  accent2: string;
  ink: string;
  paper: string;
  text: string;
  muted: string;
  grain: number;
}

export const POP: Record<ThemeId, Pop> = {
  cinematic: {
    bg: "#0b0b0d",
    bg2: "#2b1407",
    accent: "#ffb547",
    accent2: "#ff5a36",
    ink: "#0b0b0d",
    paper: "#f6efe3",
    text: "#fbf7f0",
    muted: "#b9ab97",
    grain: 0.08,
  },
  beautiful_chaos: {
    bg: "#14061f",
    bg2: "#40094d",
    accent: "#ff3d8b",
    accent2: "#3df2ff",
    ink: "#14061f",
    paper: "#fff0f7",
    text: "#ffffff",
    muted: "#d9b8e8",
    grain: 0.05,
  },
  nostalgic: {
    bg: "#20150c",
    bg2: "#5a2e14",
    accent: "#f2a541",
    accent2: "#e2553d",
    ink: "#20150c",
    paper: "#f5e8d2",
    text: "#fbf1e1",
    muted: "#cdb79a",
    grain: 0.14,
  },
  minimal: {
    bg: "#0d0d0f",
    bg2: "#1d1d23",
    accent: "#d7ff3d",
    accent2: "#ffffff",
    ink: "#0d0d0f",
    paper: "#f4f4f2",
    text: "#f7f7f5",
    muted: "#9c9c9c",
    grain: 0.03,
  },
};

export function getPop(theme: ThemeId): Pop {
  return POP[theme] ?? POP.cinematic;
}

/** Sizes are authored against a 720px-wide frame; this scales them to the real width (720 or 1080). */
export function usePx(): (n: number) => number {
  const { width } = useVideoConfig();
  return (n: number) => (n * width) / 720;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export interface CaptureDate {
  year: number;
  month: number;
  day: number;
  monthName: string;
  monthShort: string;
  weekday: string;
  time: string | null;
  dayKey: string;
}

/**
 * Parses a naive local capture time ("2026-12-09T13:41:21") by hand rather
 * than through Date, which would shift it into the render machine's timezone.
 */
export function parseCapture(capturedAt: string | null | undefined): CaptureDate | null {
  const match = capturedAt?.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  let time: string | null = null;
  if (match[4] !== undefined && match[5] !== undefined) {
    const hour = Number(match[4]);
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    time = `${h12}:${match[5]} ${hour < 12 ? "AM" : "PM"}`;
  }
  const monthName = MONTHS[month - 1];
  return {
    year,
    month,
    day,
    monthName,
    monthShort: monthName.slice(0, 3),
    weekday,
    time,
    dayKey: `${match[1]}-${match[2]}-${match[3]}`,
  };
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * "#rrggbb" plus an opacity (0-1) as rgba(). Use this rather than appending
 * two hex digits ("#ffb54755"): rendering in the visitor's browser
 * (@remotion/web-renderer) doesn't read 8-digit hex colours in gradients.
 */
export function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Number(alpha.toFixed(3))})`;
}
