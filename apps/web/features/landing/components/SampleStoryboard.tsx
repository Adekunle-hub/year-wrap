"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { movieDisplay, movieSans, movieSerif } from "@/app/fonts/movie";

/*
 * Four frames from a sample film, drawn in the movie's own fonts and colours
 * (see services/renderer/remotion/wrapped/). Sizes are in cqw so each frame
 * scales like a phone screen. Sample data only: no real user content.
 */

const DISPLAY: CSSProperties = { fontFamily: "var(--font-movie-display)", fontWeight: 400 };
const SERIF: CSSProperties = { fontFamily: "var(--font-movie-serif)", fontStyle: "italic", fontWeight: 400 };
const SANS: CSSProperties = { fontFamily: "var(--font-movie-sans)" };

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.55'/%3E%3C/svg%3E\")";

/** An out-of-focus night photo: reads as a real snapshot, not a cartoon. */
function Bokeh({ tint = "warm" }: { tint?: "warm" | "cool" | "pink" }) {
  const base = {
    warm: "linear-gradient(160deg,#3a2414,#120b08 70%)",
    cool: "linear-gradient(160deg,#10283a,#070b12 70%)",
    pink: "linear-gradient(160deg,#3b0f33,#0d0514 70%)",
  }[tint];
  const lights = {
    warm: ["#ffcf7a", "#ff8a3d", "#ffe3b0", "#ff6a3d", "#ffd28f"],
    cool: ["#7fd4ff", "#ffe08a", "#5aa8ff", "#c9f1ff", "#ffb86b"],
    pink: ["#ff6bb5", "#ffd36b", "#c86bff", "#ff9ad0", "#6bf2ff"],
  }[tint];
  const spots = [
    [18, 22, 26], [62, 14, 34], [80, 46, 22], [36, 58, 30], [12, 76, 20], [70, 80, 28], [50, 36, 16],
  ];
  return (
    <div className="absolute inset-0" style={{ background: base }}>
      {spots.map(([x, y, s], i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            left: `${x}%`,
            top: `${y}%`,
            width: `${s}%`,
            aspectRatio: "1",
            translate: "-50% -50%",
            background: `radial-gradient(circle, ${lights[i % lights.length]} 0%, ${lights[i % lights.length]}cc 45%, transparent 70%)`,
            opacity: 0.55 + (i % 3) * 0.15,
            filter: "blur(1px)",
          }}
        />
      ))}
    </div>
  );
}

function Frame({ background, children, label }: { background: string; children: ReactNode; label: string }) {
  return (
    <div
      role="img"
      aria-label={label}
      className="@container relative aspect-[9/16] w-full overflow-hidden rounded-[22px] text-white shadow-[0_24px_50px_-24px_rgba(13,15,18,0.6)] ring-1 ring-black/5 transition-transform duration-500 hover:-translate-y-2"
      style={{ background }}
    >
      {children}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-[0.16] mix-blend-overlay" style={{ backgroundImage: GRAIN }} />
    </div>
  );
}

/** Instagram-style segment bar the real movie draws at the top. */
function StoryBar({ active, color }: { active: number; color: string }) {
  return (
    <div aria-hidden="true" className="absolute inset-x-[5cqw] top-[4cqw] z-20 flex gap-[1.4cqw]">
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="h-[0.9cqw] flex-1 overflow-hidden rounded-full bg-white/25">
          <span
            className={i === active ? "yw-fill block h-full" : "block h-full"}
            style={{ background: color, width: i < active ? "100%" : i === active ? undefined : "0%" }}
          />
        </span>
      ))}
    </div>
  );
}

function TickerBand({ text, color, ink, angle, top, reverse }: { text: string; color: string; ink: string; angle: number; top: string; reverse?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="absolute left-[-20%] w-[140%] overflow-hidden py-[1.6cqw]"
      style={{ top, background: color, color: ink, rotate: `${angle}deg` }}
    >
      <div className={`flex w-max whitespace-nowrap ${reverse ? "yw-marquee-rev" : "yw-marquee"}`} style={{ ...DISPLAY, fontSize: "6.4cqw", letterSpacing: "0.04em" }}>
        {Array.from({ length: 2 }).map((_, half) => (
          <span key={half} className="flex">
            {Array.from({ length: 6 }).map((__, i) => (
              <span key={i} className="px-[2.4cqw]">{text} <span style={{ opacity: 0.55 }}>•</span></span>
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}

function OpeningFrame() {
  return (
    <Frame label="Sample opening frame: Maya's 2026, a comedy in 212 photos" background="radial-gradient(120% 80% at 50% 30%,#3a1a08 0%,#0b0b0d 70%)">
      <StoryBar active={0} color="#ffb547" />
      <div className="absolute inset-x-0 top-[24%] z-10 text-center">
        <p style={{ ...SERIF, fontSize: "11cqw", lineHeight: 1 }} className="text-[#ffe2b8]">Maya’s</p>
        <p
          style={{ ...DISPLAY, fontSize: "40cqw", lineHeight: 0.9, letterSpacing: "-0.01em", textShadow: "1.3cqw 1.3cqw 0 #ff5a36, 2.6cqw 2.6cqw 0 #ffb547" }}
          className="mt-[1cqw]"
        >
          2026
        </p>
        <p style={{ ...SANS, fontWeight: 700, fontSize: "3.6cqw", letterSpacing: "0.32em" }} className="mt-[5cqw] text-white/75">
          A COMEDY IN 212 PHOTOS
        </p>
      </div>
      <TickerBand text="2026 WRAPPED" color="#ffb547" ink="#1a0f05" angle={-7} top="73%" />
      <TickerBand text="MAYA’S YEAR" color="#ff5a36" ink="#1a0805" angle={5} top="84%" reverse />
    </Frame>
  );
}

function MomentFrame() {
  return (
    <Frame label="Sample photo frame: a tilted print dated Saturday 14 March 2026, 6:12 PM" background="#120b08">
      <div className="absolute inset-0 scale-110 opacity-60 blur-[6cqw]"><Bokeh tint="warm" /></div>
      <div className="absolute inset-0 bg-black/35" />
      <StoryBar active={1} color="#ffb547" />
      <div style={{ ...SANS, fontWeight: 700, fontSize: "3.2cqw", letterSpacing: "0.24em" }} className="absolute inset-x-[7cqw] top-[10cqw] z-10 flex justify-between text-white/70">
        <span>03 / 12</span>
        <span>THE GOOD BITS</span>
      </div>
      <div className="yw-drift absolute left-1/2 top-[15%] z-10 w-[66%] -translate-x-1/2 -rotate-[4deg] bg-[#f6f1e7] p-[2.6cqw] pb-[9cqw] shadow-[0_4cqw_10cqw_rgba(0,0,0,0.55)]">
        <div className="relative aspect-[4/5] overflow-hidden"><Bokeh tint="warm" /></div>
      </div>
      <div className="absolute inset-x-[6cqw] top-[65%] z-20 flex items-end gap-[3cqw]">
        <span style={{ ...DISPLAY, fontSize: "36cqw", lineHeight: 0.78, textShadow: "0 1.5cqw 5cqw rgba(0,0,0,0.5)" }} className="text-[#ffb547]">14</span>
        <span className="flex min-w-0 flex-col pb-[1cqw]">
          <span style={{ ...SANS, fontWeight: 700, fontSize: "4.6cqw", letterSpacing: "0.22em" }}>MARCH</span>
          <span style={{ ...SERIF, fontSize: "8.4cqw", lineHeight: 1.05 }} className="text-[#ffe2b8]">Saturday</span>
          <span style={{ ...SANS, fontWeight: 500, fontSize: "3.6cqw", letterSpacing: "0.08em" }} className="whitespace-nowrap text-white/65">6:12 PM · 2026</span>
        </span>
      </div>
    </Frame>
  );
}

/** Counts up from 0 the first time it scrolls into view (skipped with reduced motion). */
function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState(to);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / 1400);
          const eased = 1 - Math.pow(1 - t, 4); // fast start, soft landing
          setValue(Math.round(eased * to));
          if (t < 1) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick);
      },
      { threshold: 0.6 }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [to]);

  return <span ref={ref}>{value}</span>;
}

function NumbersFrame() {
  return (
    <Frame label="Sample numbers frame: 212 photos, 9 videos, 61 days captured" background="#d7ff3d">
      <StoryBar active={2} color="#0d0d0f" />
      <div aria-hidden="true" className="yw-spin absolute -right-[22%] top-[8%] size-[70%] rounded-full border-dashed" style={{ borderWidth: "2.4cqw", borderColor: "rgba(13,13,15,0.16)" }} />
      <div className="absolute inset-x-[8cqw] top-[16%] z-10 text-[#0d0d0f]">
        <p style={{ ...SANS, fontWeight: 700, fontSize: "4cqw", letterSpacing: "0.28em" }}>THIS YEAR YOU KEPT</p>
        <p style={{ ...DISPLAY, fontSize: "46cqw", lineHeight: 0.86, letterSpacing: "-0.02em" }} className="mt-[3cqw] tabular-nums">
          <CountUp to={212} />
        </p>
        <p style={{ ...DISPLAY, fontSize: "11cqw", lineHeight: 1 }}>PHOTOS</p>
        <p style={{ ...SERIF, fontSize: "8cqw" }} className="mt-[1cqw]">and 9 videos</p>
        <p style={{ ...SANS, fontWeight: 700, fontSize: "3.8cqw", letterSpacing: "0.18em" }} className="mt-[6cqw] inline-block rounded-full bg-[#0d0d0f] px-[4cqw] py-[2cqw] text-[#d7ff3d]">
          61 DAYS CAPTURED
        </p>
        <dl style={{ ...SANS, fontWeight: 500, fontSize: "3.8cqw" }} className="mt-[7cqw] divide-y divide-[#0d0d0f]/20 border-y border-[#0d0d0f]/20">
          <div className="flex justify-between py-[2.2cqw]"><dt className="opacity-70">First snap</dt><dd style={{ fontWeight: 700 }}>Jan 03</dd></div>
          <div className="flex justify-between py-[2.2cqw]"><dt className="opacity-70">Latest</dt><dd style={{ fontWeight: 700 }}>Dec 09</dd></div>
        </dl>
      </div>
    </Frame>
  );
}

function SendOffFrame() {
  const outline: CSSProperties = { ...DISPLAY, fontSize: "42cqw", lineHeight: 0.9, letterSpacing: "-0.01em" };
  return (
    <Frame label="Sample closing frame: See you in 2027, with the line Less overthinking, more saying yes" background="radial-gradient(110% 70% at 50% 75%,#5a0d5e 0%,#14061f 65%)">
      <StoryBar active={5} color="#ff3d8b" />
      <div className="absolute inset-x-0 top-[11%] h-[30%]">
        {[
          { rotate: -14, x: -26, tint: "pink" as const },
          { rotate: 9, x: 24, tint: "cool" as const },
          { rotate: -2, x: 0, tint: "warm" as const },
        ].map((print, i) => (
          <div
            key={i}
            className="absolute left-1/2 top-0 w-[34%] bg-[#f6f1e7] p-[1.6cqw] pb-[5cqw] shadow-[0_3cqw_8cqw_rgba(0,0,0,0.5)]"
            style={{ translate: `calc(-50% + ${print.x}cqw) ${i === 2 ? 3 : 0}cqw`, rotate: `${print.rotate}deg` }}
          >
            <div className="relative aspect-[4/5] overflow-hidden"><Bokeh tint={print.tint} /></div>
          </div>
        ))}
      </div>
      <div className="absolute inset-x-0 top-[52%] z-10 text-center">
        <p style={{ ...SANS, fontWeight: 700, fontSize: "4.4cqw", letterSpacing: "0.42em" }} className="text-[#3df2ff]">SEE YOU IN</p>
        <div className="relative mt-[2cqw]">
          <p style={{ ...outline, color: "transparent", WebkitTextStroke: "0.5cqw #ff3d8b" }}>2027</p>
          <p aria-hidden="true" className="yw-fill-up absolute inset-0 text-[#ff3d8b]" style={outline}>2027</p>
        </div>
        <p style={{ ...SERIF, fontSize: "7.4cqw", lineHeight: 1.15 }} className="mx-auto mt-[4cqw] max-w-[80%] text-white/90">
          “Less overthinking. More saying yes.”
        </p>
      </div>
    </Frame>
  );
}

const FRAMES = [
  { id: "open", Frame: OpeningFrame, name: "The open", note: "Your name and the year slam in over a flash of your photos." },
  { id: "moments", Frame: MomentFrame, name: "Every photo, dated", note: "In the order you took them. The date comes off the photo itself." },
  { id: "numbers", Frame: NumbersFrame, name: "Your numbers", note: "Counted from what you picked. Nothing invented." },
  { id: "send-off", Frame: SendOffFrame, name: "The send-off", note: "Ends on your words for next year, if you leave some." },
];

export function SampleStoryboard() {
  const sectionRef = useRef<HTMLElement>(null);
  // The sample frames loop forever (bars, spins, marquees, grain): only run
  // them while the section is on screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => el.toggleAttribute("data-offscreen", !entry?.isIntersecting), { rootMargin: "200px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="example"
      aria-labelledby="storyboard-title"
      data-offscreen=""
      className={`${movieDisplay.variable} ${movieSerif.variable} ${movieSans.variable} scroll-mt-6 bg-[#f6f4ee]`}
    >
      <div className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-2xl text-center">
          <p className="mb-5 inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em]"><span aria-hidden="true">✦</span>Sample film</p>
          <h2 id="storyboard-title" className="text-balance text-[clamp(2.4rem,5.4vw,4.6rem)] font-normal leading-[1.02] tracking-[-0.04em] text-foreground">
            Twenty seconds. <span className="font-serif font-normal italic tracking-[-0.04em] text-[#0d0f12]/55">Your whole year.</span>
          </h2>
          <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
            Fast cuts, the real dates from your photos, and your own words wherever you add them. These frames are from a made-up year. Yours uses your photos.
          </p>
        </div>

        <ol
          aria-label="Four frames from a sample film"
          className="-mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-auto sm:grid sm:max-w-5xl sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 lg:grid-cols-4"
        >
          {FRAMES.map(({ id, Frame: FrameArt, name, note }, index) => (
            <li key={id} className="w-[64vw] max-w-[280px] shrink-0 snap-center sm:w-auto sm:max-w-none">
              <FrameArt />
              <div className="mt-4 px-1">
                <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                  <span className="font-mono tabular-nums">{String(index + 1).padStart(2, "0")}</span>
                  <span aria-hidden="true"> / </span>
                  {name}
                </p>
                <p className="mt-1.5 text-sm leading-6 text-foreground/80">{note}</p>
              </div>
            </li>
          ))}
        </ol>

        <div className="mt-10 flex flex-col items-center gap-3">
          <Button asChild size="lg" className="h-11 rounded-[3px] px-5 text-[12px] font-bold uppercase tracking-[0.06em]">
            <a href="#choose">Choose how to begin</a>
          </Button>
          <p className="text-xs text-muted-foreground">About 20 to 35 seconds, vertical, ready to post.</p>
        </div>
      </div>
    </section>
  );
}
