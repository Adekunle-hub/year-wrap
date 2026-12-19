"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Moon } from "lucide-react";

/*
 * Frames from a sample film, drawn in the movie's own fonts (see
 * app/fonts/movie.ts). They are the page's "pictures": scattered around the
 * hero, grown to full size in the film section, and used on the big cards.
 * Sizes are in cqw so a frame scales with whatever box it is put in.
 * Sample data only: no real user content.
 */

const DISPLAY: CSSProperties = { fontFamily: "var(--font-movie-display)", fontWeight: 400 };
const SERIF: CSSProperties = { fontFamily: "var(--font-movie-serif)", fontStyle: "italic", fontWeight: 400 };
const SANS: CSSProperties = { fontFamily: "var(--font-movie-sans)" };

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E\")";

function TitleFrame() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center text-center" style={{ background: "radial-gradient(circle at 50% 35%, #667d1a 0%, #2c3a0c 45%, #0c1206 100%)" }}>
      <p style={{ ...SERIF, fontSize: "10cqw", color: "#f3f1e6" }}>2026</p>
      <p style={{ ...DISPLAY, fontSize: "40cqw", lineHeight: 0.9, color: "#fff", textShadow: "1.6cqw 1.6cqw 0 #d6f53c", letterSpacing: "-0.01em" }}>2026</p>
      <p style={{ ...SANS, fontWeight: 700, fontSize: "4cqw", letterSpacing: "0.32em", color: "#d6f53c", marginTop: "7cqw" }}>184 PHOTOS TOTAL</p>
    </div>
  );
}

function MomentFrame() {
  return (
    <div className="absolute inset-0" style={{ background: "linear-gradient(160deg,#2a1a3d,#0a0712 70%)" }}>
      {[
        [16, 20, 30, "#ff8a5c"],
        [72, 12, 36, "#8b7bff"],
        [84, 52, 24, "#ffcf7a"],
        [24, 62, 32, "#ff6bb5"],
        [60, 84, 28, "#6bf2ff"],
      ].map(([x, y, s, c], i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{ left: `${x}%`, top: `${y}%`, width: `${s}%`, aspectRatio: "1", translate: "-50% -50%", background: `radial-gradient(circle, ${c}aa 0%, transparent 70%)`, opacity: 0.7 }}
        />
      ))}
      <div className="absolute left-1/2 top-[12cqw] h-[78cqw] w-[62cqw] -translate-x-1/2 rotate-[-3deg] rounded-[3cqw] bg-[#f6f1e6] p-[1.6cqw] shadow-[0_6cqw_12cqw_rgba(0,0,0,0.55)]">
        <div className="h-full w-full rounded-[2cqw]" style={{ background: "linear-gradient(150deg,#ffb38a 0%,#c4506f 48%,#3a2a73 100%)" }} />
      </div>
      <div className="absolute inset-x-[6cqw] top-[76cqw] flex items-end gap-[3cqw]">
        <span style={{ ...DISPLAY, fontSize: "44cqw", lineHeight: 0.86, color: "#d6f53c", textShadow: "0 2cqw 5cqw rgba(0,0,0,0.5)" }}>14</span>
        <span className="pb-[2cqw]">
          <span style={{ ...SANS, fontWeight: 700, fontSize: "4cqw", letterSpacing: "0.2em", color: "#fff", display: "block" }}>MARCH</span>
          <span style={{ ...SERIF, fontSize: "6.4cqw", color: "#fff", display: "block", lineHeight: 1.05 }}>Saturday</span>
          <span style={{ ...SANS, fontWeight: 500, fontSize: "3.2cqw", letterSpacing: "0.1em", color: "#d6f53c", display: "block", marginTop: "1cqw" }}>9:42 PM · 2026</span>
        </span>
      </div>
    </div>
  );
}

function NumbersFrame() {
  return (
    <div className="absolute inset-0 flex flex-col justify-center bg-[#f1efe8] px-[9cqw] text-[#0d0f12]">
      <p style={{ ...SANS, fontWeight: 700, fontSize: "3.4cqw", letterSpacing: "0.26em" }}>THIS YEAR YOU KEPT</p>
      <p style={{ ...DISPLAY, fontSize: "50cqw", lineHeight: 0.9, marginTop: "2cqw" }}>184</p>
      <p style={{ ...DISPLAY, fontSize: "14cqw", lineHeight: 1 }}>PHOTOS</p>
      <p style={{ ...SERIF, fontSize: "6.6cqw", marginTop: "3cqw" }}>and 9 videos</p>
      <p className="mt-[9cqw] inline-block self-start rounded-full bg-[#0d0f12] px-[4cqw] py-[1.6cqw]" style={{ ...SANS, fontWeight: 700, fontSize: "3cqw", letterSpacing: "0.16em", color: "#fff" }}>
        291 DAYS CAPTURED
      </p>
    </div>
  );
}

function AwardFrame() {
  return (
    <div className="absolute inset-0 flex flex-col items-center text-center" style={{ background: "radial-gradient(circle at 50% 30%, #2f3a0e 0%, #0c1206 70%)" }}>
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-70"
        style={{ background: "repeating-conic-gradient(from 0deg at 50% 32%, rgba(214,245,60,0.16) 0deg 6deg, transparent 6deg 14deg)" }}
      />
      <div className="relative mt-[20cqw] flex h-[34cqw] w-[34cqw] items-center justify-center rounded-full border-[1cqw] border-[#d6f53c] bg-[#0c1206] shadow-[0_0_8cqw_rgba(214,245,60,0.45)]">
        <Moon className="h-[16cqw] w-[16cqw] text-[#d6f53c]" strokeWidth={1.6} />
      </div>
      <p style={{ ...SANS, fontWeight: 700, fontSize: "3.2cqw", letterSpacing: "0.34em", color: "#d6f53c", marginTop: "9cqw" }}>OFFICIAL 2026 AWARD</p>
      <p style={{ ...DISPLAY, fontSize: "17cqw", lineHeight: 0.92, color: "#fff", marginTop: "3cqw", padding: "0 4cqw", textTransform: "uppercase" }}>Night Owl Laureate</p>
      <p style={{ ...SERIF, fontSize: "6cqw", color: "#d6f53c", marginTop: "5cqw", padding: "0 8cqw", lineHeight: 1.2 }}>41 photos after 10pm. The night shift saw everything.</p>
    </div>
  );
}

export const FRAMES = [TitleFrame, MomentFrame, NumbersFrame, AwardFrame];

/** One frame, sized by whatever box it sits in (9:16). */
export function MiniFrame({ index, className = "" }: { index: number; className?: string }) {
  const Frame = FRAMES[index % FRAMES.length];
  return (
    <div className={`@container relative aspect-[9/16] w-full overflow-hidden ${className}`}>
      <Frame />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.16] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
    </div>
  );
}

/** The sample film, cycling through its frames with a story progress bar. */
export function FilmPlayer() {
  const [index, setIndex] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (reduce) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % FRAMES.length), 3000);
    return () => window.clearInterval(timer);
  }, [reduce]);

  const Frame = FRAMES[index];
  return (
    <div className="@container relative h-full w-full overflow-hidden bg-black">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={index}
          className="absolute inset-0"
          initial={reduce ? false : { opacity: 0, scale: 1.1, filter: "blur(10px)" }}
          animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
          exit={reduce ? undefined : { opacity: 0, scale: 0.95, filter: "blur(8px)" }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <Frame />
        </motion.div>
      </AnimatePresence>
      <div aria-hidden="true" className="absolute inset-x-[5cqw] top-[4.5cqw] z-20 flex gap-[1.4cqw]">
        {FRAMES.map((_, i) => (
          <span key={i} className="h-[0.9cqw] flex-1 overflow-hidden rounded-full bg-white/25">
            <span className="block h-full rounded-full bg-[#d6f53c] transition-[width] duration-700" style={{ width: i <= index ? "100%" : "0%" }} />
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.16] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
    </div>
  );
}
