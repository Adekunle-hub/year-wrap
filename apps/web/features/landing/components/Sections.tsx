"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "framer-motion";
import { ArrowRight, Camera, Layers, Plus, Sparkles, type LucideIcon } from "lucide-react";
import { BrandMark } from "@/components/shared/BrandMark";
import type { ExperienceMode } from "@/lib/types";
import { FilmPlayer, MiniFrame } from "./Frames";

/* Shared bits ------------------------------------------------------- */

/** The black, square, uppercase button used everywhere. */
export const BTN =
  "inline-flex h-11 items-center justify-center gap-2.5 rounded-[3px] bg-[#0d0f12] px-5 text-[12px] font-bold uppercase tracking-[0.06em] text-white transition-colors duration-300 hover:bg-[#2b2f36] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d0f12] focus-visible:ring-offset-2";
const BTN_LIGHT =
  "inline-flex h-11 items-center justify-center gap-2.5 rounded-[3px] bg-white px-5 text-[12px] font-bold uppercase tracking-[0.06em] text-[#0d0f12] transition-colors duration-300 hover:bg-[#e9e6dd] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white";

const H2 = "text-balance text-[clamp(2.4rem,5.4vw,4.6rem)] font-normal leading-[1.02] tracking-[-0.04em]";

function Label({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <p className={`inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.08em] ${className}`}>
      <span aria-hidden="true">✦</span>
      {children}
    </p>
  );
}

const LINKS = [
  { href: "#story", label: "Process" },
  { href: "#choose", label: "Start" },
  { href: "#example", label: "Sample film" },
  { href: "#faq", label: "FAQ" },
  { href: "/wall", label: "The wall" },
];

/* Nav: a small dark bar, centred, with a menu ---------------------- */

export function Nav() {
  const [open, setOpen] = useState(false);
  return (
    <header className="pointer-events-none fixed inset-x-0 top-3 z-50 flex justify-center px-3">
      <div className="pointer-events-auto w-full max-w-[460px]">
        <nav aria-label="Main navigation" className="flex h-[52px] items-center justify-between rounded-[4px] bg-[#0d0f12] pl-4 pr-3 text-white shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)]">
          <Link href="/" className="flex items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
            <BrandMark className="size-6 [--primary:#ffffff] [--primary-foreground:#0d0f12]" />
            <span className="text-[15px] font-semibold tracking-tight">YearWrapped</span>
          </Link>
          <button
            type="button"
            aria-expanded={open}
            aria-controls="site-menu"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
            className="flex h-9 w-12 flex-col items-center justify-center gap-[7px] rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <span className={`h-px w-8 bg-white transition-transform duration-300 ${open ? "translate-y-[4px] rotate-12" : ""}`} />
            <span className={`h-px w-8 bg-white transition-transform duration-300 ${open ? "-translate-y-[4px] -rotate-12" : ""}`} />
          </button>
        </nav>
        {open && (
          <div id="site-menu" className="mt-1.5 rounded-[4px] bg-[#0d0f12] p-2 text-white shadow-[0_20px_40px_-12px_rgba(0,0,0,0.5)]">
            <ul>
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} onClick={() => setOpen(false)} className="flex items-center justify-between rounded-[3px] px-3 py-3.5 text-[15px] transition-colors hover:bg-white/10">
                    {l.label}
                    <ArrowRight aria-hidden="true" className="size-4 text-white/50" />
                  </a>
                </li>
              ))}
            </ul>
            <a href="#choose" onClick={() => setOpen(false)} className={`${BTN_LIGHT} mt-1 w-full`}>
              Create your movie <span aria-hidden="true">✦</span>
            </a>
          </div>
        )}
      </div>
    </header>
  );
}

/* Hero: one long scroll ---------------------------------------------
 * 1. The pictures start stacked in the middle, behind the headline.
 * 2. Scrolling spreads them out to their places around it.
 * 3. The text fades away except the last line, "one short [ ] film", and
 *    the film grows out of the gap in it until it fills the screen.
 * Everything is driven by scroll position (framer-motion useScroll).
 */

// Where each frame ends up. Desktop: x/y are % of the screen (top-left corner),
// w is its width at a 1440px screen. Phone: m is [x %, y %, width in px] around the
// text, or null to leave that frame out. d: how fast it drifts away later.
type Spot = { x: number; y: number; w: number; f: number; d: number; m: [number, number, number] | null };
const SCATTER: Spot[] = [
  { x: 3, y: 17, w: 104, f: 0, d: 0.5, m: [4, 9, 66] },
  { x: 88, y: 5, w: 92, f: 3, d: 1, m: [76, 8, 66] },
  { x: 15, y: 54, w: 84, f: 2, d: 0.7, m: [-13, 40, 60] },
  { x: 77, y: 38, w: 88, f: 1, d: 0.4, m: [93, 47, 60] },
  { x: 85, y: 66, w: 100, f: 0, d: 0.9, m: [72, 77, 78] },
  { x: 4, y: 74, w: 96, f: 3, d: 0.6, m: [5, 79, 78] },
  { x: 60, y: 84, w: 76, f: 2, d: 0.8, m: [39, 87, 58] },
  { x: 33, y: 86, w: 74, f: 1, d: 0.5, m: null },
];

/** The pictures stay stacked until the page has scrolled this far (0.0625 of the hero's
 *  scroll length = about 15% of the screen height); then they spread out. */
const HOLD = 0.0625;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Words that fade from pale grey to ink one after another, like Cubekit's headline. */
function Words({ text, start, reduce }: { text: string; start: number; reduce: boolean }) {
  return (
    <>
      {text.split(" ").map((word, i) => (
        <motion.span
          key={i}
          initial={reduce ? false : { color: "rgba(13,15,18,0.14)" }}
          animate={{ color: "#0d0f12" }}
          transition={{ duration: 0.9, delay: start + i * 0.09, ease: "easeOut" }}
          className="inline-block"
        >
          {word}&nbsp;
        </motion.span>
      ))}
    </>
  );
}

export function Hero() {
  const reduce = !!useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const gapRef = useRef<HTMLSpanElement>(null);
  const { scrollYProgress: raw } = useScroll({ target: ref, offset: ["start start", "end end"] });
  // A light spring so every layer glides to where the scroll is, never jumps.
  const p = useSpring(raw, { stiffness: 110, damping: 28, mass: 0.5 });

  // Stage and gap measurements live in motion values so scrolling never re-renders.
  const W = useMotionValue(0);
  const H = useMotionValue(0);
  const gx = useMotionValue(0);
  const gy = useMotionValue(0);
  const gw = useMotionValue(0);
  const gh = useMotionValue(0);

  useEffect(() => {
    const measure = () => {
      const stage = stageRef.current;
      const gap = gapRef.current;
      if (!stage || !gap) return;
      const sr = stage.getBoundingClientRect();
      const gr = gap.getBoundingClientRect();
      W.set(sr.width);
      H.set(sr.height);
      gx.set(gr.left + gr.width / 2 - (sr.left + sr.width / 2));
      gy.set(gr.top + gr.height / 2 - (sr.top + sr.height / 2));
      gw.set(gr.width);
      gh.set(gr.height);
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (stageRef.current) observer.observe(stageRef.current);
    window.addEventListener("resize", measure);
    document.fonts?.ready.then(measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [W, H, gx, gy, gw, gh]);

  const tBox = useTransform(p, (v) => easeOut((v - 0.3) / 0.45));
  const boxW = useTransform([tBox, W, gw] as MotionValue<number>[], ([t, w, g]: number[]) => lerp(g, w * 0.88, t));
  const boxH = useTransform([tBox, H, gh] as MotionValue<number>[], ([t, h, g]: number[]) => lerp(g, h * 0.74, t));
  const boxX = useTransform([tBox, gx] as MotionValue<number>[], ([t, x]: number[]) => x * (1 - t));
  const boxY = useTransform([tBox, gy] as MotionValue<number>[], ([t, y]: number[]) => y * (1 - t));
  const boxOpacity = useTransform(p, [0.27, 0.31], [0, 1]);
  // The two words either side of the gap slide apart as the film grows, like Cubekit.
  const shift = useTransform([boxW, gw] as MotionValue<number>[], ([b, g]: number[]) => Math.max(0, (b - g) / 2));
  // At rest the gap is closed (the words touch, reading "one short film"); it opens as you scroll.
  const closing = useTransform(p, [HOLD, 0.27], [1, 0]);
  const wordL = useTransform([shift, closing, gw] as MotionValue<number>[], ([sh, c, g]: number[]) => -sh + c * (g / 2));
  const wordR = useTransform([shift, closing, gw] as MotionValue<number>[], ([sh, c, g]: number[]) => sh - c * (g / 2));
  const caption = useTransform(p, [0.78, 0.9], [0, 1]);
  const fadeA = useTransform(p, [0.3, 0.42], [1, 0]);
  const fadeB = useTransform(p, [0.55, 0.7], [1, 0]);
  const textY = useTransform(p, [0.3, 0.45], [0, -48]);

  if (reduce) {
    return (
      <section aria-labelledby="home-title" className="relative isolate overflow-hidden px-5 pb-16 pt-32">
        <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
          <Label>Your 2026, remembered</Label>
          <h1 id="home-title" className="mt-6 text-balance text-[clamp(2.9rem,7.2vw,6.4rem)] font-normal leading-[0.98] tracking-[-0.045em]">
            Your year of photos &amp; stories as one short film
          </h1>
          <p className="mt-6 max-w-md text-balance text-[15px] leading-6 text-[#666a70]">Made from the photos and videos you choose, with the real dates, your own words and a song of your pick.</p>
          <a href="#choose" className={`${BTN} mt-8`}>Create your movie <span aria-hidden="true">✦</span></a>
        </div>
        <div className="mx-auto mt-14 aspect-[9/16] w-[min(70vw,320px)] overflow-hidden rounded-[10px] bg-black">
          <FilmPlayer />
        </div>
      </section>
    );
  }

  return (
    <div ref={ref} className="relative h-[340vh]">
      <section ref={stageRef} aria-labelledby="home-title" className="sticky top-0 h-screen w-full overflow-hidden">
        {SCATTER.map((s, i) => (
          <ScatterFrame key={i} {...s} p={p} W={W} H={H} />
        ))}

        <div className="absolute inset-0 z-10 flex items-center justify-center px-5">
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <motion.div style={{ opacity: fadeA, y: textY }}>
              <Label>Your 2026, remembered</Label>
            </motion.div>
            <h1 id="home-title" className="mt-6 text-balance text-[clamp(2.9rem,7.2vw,6.4rem)] font-normal leading-[0.98] tracking-[-0.045em]">
              <motion.span style={{ opacity: fadeA, y: textY }} className="block">
                <Words text="Your year of" start={0.1} reduce={reduce} />
              </motion.span>
              <motion.span style={{ opacity: fadeA, y: textY }} className="block">
                <Words text="photos & stories as" start={0.35} reduce={reduce} />
              </motion.span>
              <span className="flex items-center justify-center">
                <motion.span style={{ opacity: fadeB, x: wordL }} className="inline-block">
                  <Words text="one short" start={0.7} reduce={reduce} />
                </motion.span>
                <span ref={gapRef} aria-hidden="true" className="inline-block h-[0.72em] w-[0.95em] shrink-0" />
                <motion.span style={{ opacity: fadeB, x: wordR }} className="inline-block">
                  <Words text="film" start={0.95} reduce={reduce} />
                </motion.span>
              </span>
            </h1>
            <motion.div style={{ opacity: fadeA, y: textY }} className="flex flex-col items-center">
              <p className="mt-6 max-w-md text-balance text-[15px] leading-6 text-[#666a70] sm:text-base">
                Made from the photos and videos you choose, with the real dates, your own words and a song of your pick.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center gap-5">
                <a href="#choose" className={BTN}>
                  Create your movie <span aria-hidden="true">✦</span>
                </a>
                <a href="#example" className="text-[12px] font-bold uppercase tracking-[0.06em] underline decoration-[#0d0f12]/30 underline-offset-[6px] transition hover:decoration-[#0d0f12]">
                  Watch a sample
                </a>
              </div>
            </motion.div>
          </div>
        </div>

        {/* the film that grows out of the gap in the last line */}
        <motion.div
          style={{ width: boxW, height: boxH, x: boxX, y: boxY, opacity: boxOpacity }}
          className="absolute inset-0 z-20 m-auto flex items-center justify-center overflow-hidden rounded-[4px] bg-[#0d0f12]"
        >
          <div className="relative aspect-[9/16] h-[92%] overflow-hidden rounded-[10px]">
            <FilmPlayer />
          </div>
          <motion.p style={{ opacity: caption }} className="absolute inset-x-0 bottom-5 text-center text-[11px] font-semibold uppercase tracking-[0.1em] text-white/80">
            Your photos · your words · your song
          </motion.p>
        </motion.div>
      </section>
    </div>
  );
}

function ScatterFrame({
  x, y, w, f, d, m, p, W, H,
}: Spot & { p: MotionValue<number>; W: MotionValue<number>; H: MotionValue<number> }) {
  // Where this frame sits for the current screen: left %, top %, width px (or null = leave out).
  const geo = (sw: number): [number, number, number] | null =>
    sw >= 768 ? [x, y, Math.max(52, (w / 1440) * sw)] : m;

  const spread = useTransform(p, (v) => easeOut((v - HOLD) / (0.3 - HOLD)));
  const left = useTransform(W, (sw) => `${geo(sw)?.[0] ?? 0}%`);
  const top = useTransform(W, (sw) => `${geo(sw)?.[1] ?? 0}%`);
  const width = useTransform(W, (sw) => `${geo(sw)?.[2] ?? 0}px`);
  const display = useTransform(W, (sw) => (sw > 0 && geo(sw) ? "block" : "none"));
  // From the middle of the screen (behind the text) out to its place.
  const tx = useTransform([spread, W] as MotionValue<number>[], ([t, sw]: number[]) => {
    const g = geo(sw);
    return g ? (sw / 2 - (g[0] / 100) * sw - g[2] / 2) * (1 - t) : 0;
  });
  const ty = useTransform([spread, W, H] as MotionValue<number>[], ([t, sw, sh]: number[]) => {
    const g = geo(sw);
    return g ? (sh / 2 - (g[1] / 100) * sh - (g[2] * 16) / 9 / 2) * (1 - t) : 0;
  });
  const drift = useTransform(p, [0.3, 0.55], [0, -420 * d]);
  const scale = useTransform(spread, (t) => lerp(0.55, 1, t));
  const rotate = useTransform(spread, (t) => lerp(i2deg(x, y), 0, t));
  const opacity = useTransform(p, [0.3, 0.5], [1, 0]);
  const yAll = useTransform([ty, drift] as MotionValue<number>[], ([a, b]: number[]) => a + b);
  return (
    <motion.div aria-hidden="true" style={{ left, top, width, display, x: tx, y: yAll, scale, rotate, opacity }} className="absolute z-0 will-change-transform">
      <MiniFrame index={f} className="rounded-[4px] shadow-[0_18px_40px_-18px_rgba(13,15,18,0.55)]" />
    </motion.div>
  );
}

/** A small, stable tilt for each frame while it is still stacked. */
function i2deg(x: number, y: number) {
  return ((x * 7 + y * 3) % 24) - 12;
}

/* Story: cream block, process rows and counters --------------------- */

function CountUp({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-10% 0px" });
  const reduce = useReducedMotion();
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, to, { duration: reduce ? 0 : 1.6, ease: "easeOut", onUpdate: (v) => setN(Math.round(v)) });
    return () => controls.stop();
  }, [inView, to, reduce]);
  return (
    <span ref={ref}>
      {n}
      {suffix}
    </span>
  );
}

const STEPS = [
  { n: "01", title: "Choose moments", text: "Pick the photos and videos. You approve every frame." },
  { n: "02", title: "Add your story", text: "Say it, type it, or skip it. Your words land on screen." },
  { n: "03", title: "Press play", text: "A vertical film of your year, dated and ready to post." },
];

const STATS: Array<{ to: number; suffix: string; text: string }> = [
  { to: 35, suffix: "s", text: "Longest film, vertical and ready to post" },
  { to: 0, suffix: "", text: "Accounts to create" },
  { to: 3, suffix: "", text: "Ways to begin" },
];

export function Story() {
  return (
    <section id="story" aria-labelledby="story-title" className="scroll-mt-4 bg-[#f6f4ee]">
      <div aria-hidden="true" className="overflow-hidden border-y border-[#0d0f12]/15 py-3">
        <div className="tape-track flex whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.1em]">
          {[0, 1].map((half) => (
            <div key={half} className="flex shrink-0">
              {Array.from({ length: 8 }).map((_, i) => (
                <span key={i} className="px-4">
                  Your photos · Your stories · Your song · Your year ✦
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-8 sm:py-20">
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <Label>Process</Label>
            <h2 id="story-title" className={`${H2} mt-6`}>
              How it works
            </h2>
            <p className="mt-7 max-w-md text-[15px] leading-7 text-[#4d5157]">
              Every year leaves a camera roll nobody scrolls back through. YearWrapped turns it into a short film: your photos in order, the real date on each one, your words, and a song you pick.
            </p>
            <a href="#choose" className={`${BTN} mt-9`}>
              Start now <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.5} />
            </a>
          </div>

          <ol aria-label="How YearWrapped works" className="border-t border-[#0d0f12]/15">
            {STEPS.map((step) => (
              <li key={step.n} className="grid grid-cols-[3.5rem_1fr] gap-4 border-b border-[#0d0f12]/15 py-7 sm:grid-cols-[5rem_1fr]">
                <span className="text-sm font-semibold text-[#0d0f12]/40">{step.n}</span>
                <span>
                  <h3 className="text-2xl font-normal tracking-[-0.03em] sm:text-3xl">{step.title}</h3>
                  <p className="mt-2 max-w-sm text-[15px] leading-6 text-[#666a70]">{step.text}</p>
                </span>
              </li>
            ))}
          </ol>
        </div>

        <dl className="mt-20 grid gap-px overflow-hidden border-t border-[#0d0f12]/15 sm:mt-28 sm:grid-cols-3">
          {STATS.map((s) => (
            <div key={s.text} className="border-b border-[#0d0f12]/15 py-8 sm:border-b-0 sm:border-r sm:py-10 sm:pl-8 sm:first:pl-0 sm:last:border-r-0">
              <dt className="text-[clamp(3.4rem,7vw,6rem)] font-normal leading-none tracking-[-0.05em]">
                <CountUp to={s.to} suffix={s.suffix} />
              </dt>
              <dd className="mt-3 max-w-[16rem] text-[13px] leading-5 text-[#666a70]">{s.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* Choose: big cards that stack as you scroll ------------------------ */

export type Mode = { id: ExperienceMode; icon: LucideIcon; title: string; description: string; hint: string; frame: number };

export const MODES: Mode[] = [
  { id: "camera_roll", icon: Camera, title: "My camera roll", description: "Choose photos and videos. No questions required.", hint: "Start with your media", frame: 1 },
  { id: "tell_my_story", icon: Sparkles, title: "Tell my story", description: "Six short, skippable prompts. Answer by voice or text.", hint: "Start with your words", frame: 2 },
  { id: "full", icon: Layers, title: "Full experience", description: "Bring your photos and add the stories behind them.", hint: "Bring both together", frame: 3 },
];

const CARD_BG = [
  "radial-gradient(120% 90% at 20% 0%, #2a2f38 0%, #0d0f12 60%)",
  "radial-gradient(120% 90% at 80% 0%, #3a3530 0%, #0d0f12 62%)",
  "radial-gradient(120% 90% at 50% 0%, #1f2a22 0%, #0d0f12 62%)",
];
const CARD_TILT = [-2.2, 1.6, -1.1];

export function ModeStack({
  loading, error, onSelect,
}: { loading: ExperienceMode | null; error: string | null; onSelect: (m: ExperienceMode) => void }) {
  return (
    <section id="choose" aria-labelledby="choose-title" className="scroll-mt-4 bg-white">
      <div className="mx-auto w-full max-w-7xl px-5 pb-16 pt-14 sm:px-8 sm:pb-24 sm:pt-20">
        <div className="mx-auto max-w-3xl text-center">
          <Label>Start</Label>
          <h2 id="choose-title" className={`${H2} mt-6`}>
            Three ways in, one film out
          </h2>
          <p className="mx-auto mt-5 max-w-md text-[15px] leading-7 text-[#666a70]">A camera roll, your own words, or both. You decide what goes in.</p>
        </div>

        <ul aria-label="Choose a movie-making mode" className="mx-auto mt-10 max-w-5xl">
          {MODES.map((m, i) => (
            <li key={m.id} className="sticky pb-6 sm:pb-10" style={{ top: `${88 + i * 18}px`, zIndex: i + 1 }}>
              <button
                type="button"
                disabled={loading !== null}
                aria-busy={loading === m.id}
                onClick={() => onSelect(m.id)}
                style={{ background: CARD_BG[i], rotate: `${CARD_TILT[i]}deg` }}
                className="group relative block h-[58vh] min-h-[360px] w-full overflow-hidden rounded-[4px] text-left text-white shadow-[0_30px_60px_-30px_rgba(0,0,0,0.7)] transition-transform duration-500 hover:scale-[1.012] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d0f12] focus-visible:ring-offset-4 disabled:cursor-wait"
              >
                <div aria-hidden="true" className="absolute -right-[3%] top-[14%] hidden w-[17%] rotate-[7deg] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)] transition-transform duration-700 group-hover:-translate-y-3 group-hover:rotate-[4deg] sm:block">
                  <MiniFrame index={m.frame} className="rounded-[6px]" />
                </div>
                <div aria-hidden="true" className="absolute -left-[2%] bottom-[-14%] hidden w-[14%] rotate-[-8deg] opacity-90 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.8)] sm:block">
                  <MiniFrame index={(m.frame + 1) % 4} className="rounded-[6px]" />
                </div>
                <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(13,15,18,0.55),transparent_55%)]" />
                <div className="relative flex h-full flex-col items-center justify-center px-6 text-center">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">
                    <span aria-hidden="true">✦ </span>
                    {m.hint}
                  </span>
                  <span className="mt-4 text-[clamp(1.9rem,5vw,4.2rem)] uppercase leading-[1] tracking-[0.01em]" style={{ fontFamily: "var(--font-cube-serif)", fontWeight: 400 }}>
                    {m.title}
                  </span>
                  <span className="mt-4 max-w-sm text-[14px] leading-6 text-white/70">{m.description}</span>
                  <span className="mt-7 inline-flex h-11 items-center gap-2.5 rounded-[3px] bg-white px-5 text-[12px] font-bold uppercase tracking-[0.06em] text-[#0d0f12] transition-colors group-hover:bg-[#e9e6dd]">
                    {loading === m.id ? <span role="status">Starting…</span> : <>Start here <Plus aria-hidden="true" className="size-3.5" strokeWidth={2.5} /></>}
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>

        {error && <p role="alert" className="mx-auto mt-4 max-w-lg text-center text-sm text-red-600">{error}</p>}
        <p className="mt-6 text-center text-[13px] text-[#666a70]">No account needed. Every prompt is optional.</p>
      </div>
    </section>
  );
}

/* FAQ --------------------------------------------------------------- */

const FAQ = [
  { q: "Do I need an account?", a: "No. Pick a way to start and you are in." },
  { q: "How long is the film?", a: "About 20 to 35 seconds, vertical, and saved at 1080 by 1920 on a computer. That is the size social apps want." },
  { q: "Where do the dates come from?", a: "From the photo itself when it has camera data. If it does not (WhatsApp images, screenshots), from the date in the file name, and then from the file's own date. A photo with no date anywhere is shown without one." },
  { q: "How long does it take to make?", a: "You can press play on the movie straight away. The video file you save is made in your browser and takes a minute or two, so keep the tab open until it says it is ready." },
  { q: "Can I add a song?", a: "Yes. A Spotify song plays alongside the movie on the page, and listeners who are not signed in to Spotify hear a 30 second preview. Spotify does not allow its audio inside a video file, so the saved video only includes audio you upload yourself." },
  { q: "Is it private?", a: "Private by default. Your movie is not public unless you create a share link, and you can leave a note on the wall or not." },
];

export function Faq() {
  return (
    <section id="faq" aria-labelledby="faq-title" className="scroll-mt-4 bg-white">
      <div className="mx-auto grid w-full max-w-7xl gap-8 px-5 pb-16 sm:px-8 sm:pb-24 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <div>
          <Label>FAQ</Label>
          <h2 id="faq-title" className={`${H2} mt-6`}>
            Frequently asked questions
          </h2>
        </div>
        <div className="border-t border-[#0d0f12]/15">
          {FAQ.map((item) => (
            <details key={item.q} className="group border-b border-[#0d0f12]/15">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 text-lg tracking-[-0.02em] marker:hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0d0f12] [&::-webkit-details-marker]:hidden sm:text-xl">
                {item.q}
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-[#0d0f12]/20 transition-all duration-300 group-open:rotate-45 group-open:bg-[#0d0f12] group-open:text-white">
                  <Plus aria-hidden="true" className="size-4" strokeWidth={1.8} />
                </span>
              </summary>
              <p className="max-w-xl pb-7 text-[15px] leading-7 text-[#666a70]">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* Closing call to action -------------------------------------------- */

export function Cta() {
  return (
    <section aria-labelledby="cta-title" className="bg-[#f6f4ee]">
      <div className="mx-auto flex w-full max-w-3xl flex-col items-center px-5 py-16 text-center sm:py-24">
        <Label>Ready when you are</Label>
        <h2 id="cta-title" className={`${H2} mt-6`}>
          Make time for your year, create your movie
        </h2>
        <p className="mt-6 max-w-md text-[15px] leading-7 text-[#666a70]">
          Step away from the scroll and spend five minutes with the moments you kept. The film does the rest.
        </p>
        <a href="#choose" className={`${BTN} mt-9`}>
          Create your movie <span aria-hidden="true">✦</span>
        </a>
      </div>
    </section>
  );
}

/* Footer: dark, columns, and the name set huge ---------------------- */

export function SiteFooter() {
  return (
    <footer className="bg-[#0d0f12] text-white">
      <div className="mx-auto grid w-full max-w-7xl gap-12 px-5 pb-10 pt-12 sm:px-8 md:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" className="inline-flex items-center gap-2">
            <BrandMark className="size-7 [--primary:#ffffff] [--primary-foreground:#0d0f12]" />
            <span className="text-lg font-semibold tracking-tight">YearWrapped</span>
          </Link>
          <p className="mt-5 max-w-[16rem] text-[14px] leading-6 text-white/55">Your memories. Your choices. Your movie.</p>
        </div>
        <FooterColumn title="Pages" items={[["Process", "#story"], ["Start", "#choose"], ["Sample film", "#example"], ["FAQ", "#faq"]]} />
        <FooterColumn title="More" items={[["The wall", "/wall"], ["Create your movie", "#choose"]]} />
        <div>
          <p className="text-[13px] text-white/45">Made by</p>
          <p className="mt-2 text-lg tracking-tight">Mujeeb Ishola</p>
          <p className="mt-6 text-[13px] text-white/45">© 2026 YearWrapped</p>
        </div>
      </div>

      <div aria-hidden="true" className="relative overflow-hidden" style={{ background: "radial-gradient(120% 140% at 50% 0%, #667d1a 0%, #2c3a0c 42%, #0c1206 100%)" }}>
        <div className="cube-grain" />
        <p className="relative select-none whitespace-nowrap py-2 text-center text-[17.6vw] font-normal uppercase leading-[0.95] tracking-[-0.05em] text-white" style={{ fontFamily: "var(--font-movie-display)" }}>
          YearWrapped
        </p>
      </div>
    </footer>
  );
}

function FooterColumn({ title, items }: { title: string; items: Array<[string, string]> }) {
  return (
    <div>
      <p className="text-[13px] text-white/45">{title}</p>
      <ul className="mt-4 space-y-3">
        {items.map(([label, href]) => (
          <li key={label}>
            {href.startsWith("/") ? (
              <Link href={href} className="text-[15px] transition-colors hover:text-white/60">{label}</Link>
            ) : (
              <a href={href} className="text-[15px] transition-colors hover:text-white/60">{label}</a>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
