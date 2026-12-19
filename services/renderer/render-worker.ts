/**
 * Standalone render worker. Polls the Python/FastAPI backend
 * (services/backend) for queued render jobs over HTTP, claims one, renders
 * the shared Remotion composition (remotion/compositions/YearWrappedMovie.tsx
 * — the exact same component the in-app preview uses), post-processes the
 * output with FFmpeg, and streams the result back to the backend.
 *
 * UNVERIFIED end-to-end: this talks to services/backend's
 * /api/v1/renders/* endpoints exactly as app/api/v1/renders.py defines
 * them, but the two have never actually been run together (no Python
 * interpreter is available in the environment this was written in — see
 * TASKS.md "Verified vs. Stubbed").
 *
 * Run with `npm run worker` (polls continuously) or `npm run worker:once`
 * (claims and processes a single job, then exits — handy for local testing
 * without leaving a process running). In production this script is the
 * entrypoint of the Dockerized worker container — see Dockerfile.
 */
import path from "node:path";
import fs from "node:fs/promises";
import os from "node:os";
import http from "node:http";
import { bundle } from "@remotion/bundler";
import { makeCancelSignal, openBrowser, renderMedia, selectComposition } from "@remotion/renderer";
import ffmpegPath from "@ffmpeg-installer/ffmpeg";
import ffmpeg from "fluent-ffmpeg";

ffmpeg.setFfmpegPath(ffmpegPath.path);

const BACKEND_BASE_URL = process.env.BACKEND_BASE_URL ?? "http://localhost:8000";
const API_PREFIX = "/api/v1";
const INTERNAL_TOKEN = process.env.RENDERER_INTERNAL_TOKEN ?? "dev-only-insecure-renderer-token";
const WORKER_ID = process.env.WORKER_ID ?? `renderer-${os.hostname()}-${process.pid}`;
// Minimum render budget; longer movies get more (see renderTimeoutMs below).
const RENDER_TIMEOUT_MS = Number(process.env.RENDER_TIMEOUT_MS ?? 5 * 60_000);
// Generous per-frame allowance: an 8-photo, 785-frame movie took ~6 min here.
const RENDER_MS_PER_FRAME = Number(process.env.RENDER_MS_PER_FRAME ?? 900);

function renderTimeoutMs(frames: number): number {
  return Math.max(RENDER_TIMEOUT_MS, frames * RENDER_MS_PER_FRAME);
}
// How often an idle worker asks for a new movie: a new render starts within
// a second instead of up to 4 (the check is one indexed query).
const POLL_INTERVAL_MS = Number(process.env.WORKER_POLL_INTERVAL_MS ?? 1000);
// How long Remotion waits for the page (and each delayRender, e.g. photos
// loading from the backend) before giving up. Raise it when the backend is
// far away or slow, such as a sleeping free-tier host.
const DELAY_TIMEOUT_MS = Number(process.env.RENDER_DELAY_TIMEOUT_MS ?? 30_000);
// Parallel Chrome tabs per render. Remotion's default is half the cores.
const RENDER_CONCURRENCY = Number(process.env.RENDER_CONCURRENCY ?? Math.max(1, os.cpus().length));
// "angle" draws on the GPU through Direct3D on Windows (~40% faster here than
// Chrome's software default). Elsewhere keep Remotion's default unless set,
// since a GPU-less Linux box would fail with it.
type GlRenderer = "angle" | "egl" | "swiftshader" | "swangle" | "vulkan" | "angle-egl";
const RENDER_GL = (process.env.RENDER_GL || (process.platform === "win32" ? "angle" : "")) as GlRenderer | "";

// x264 speed/size trade-off. "veryfast" encodes several times faster than
// Remotion's default ("medium") and the encoder shares the CPU with Chrome,
// so this shortens the render itself. crf 20 keeps it visually clean.
const X264_PRESET = (process.env.RENDER_X264_PRESET ?? "veryfast") as "veryfast";
const RENDER_CRF = Number(process.env.RENDER_CRF ?? 20);

// One Chrome for every job: launching it costs a few seconds per render.
// Reopened if it crashes or a render fails.
type Browser = Awaited<ReturnType<typeof openBrowser>>;
let sharedBrowser: Browser | null = null;
async function getBrowser(): Promise<Browser> {
  if (!sharedBrowser) {
    sharedBrowser = await openBrowser("chrome", { chromiumOptions: RENDER_GL ? { gl: RENDER_GL } : {} });
  }
  return sharedBrowser;
}
async function dropBrowser(): Promise<void> {
  const b = sharedBrowser;
  sharedBrowser = null;
  await b?.close({ silent: true }).catch(() => undefined);
}

// Bundling the Remotion project takes ~12s, and it only changes when its
// source does. Reuse it across jobs; rebuild when anything under remotion/ or
// public/ is newer than the cached bundle (tsx watch doesn't see those files).
const BUNDLE_SOURCES = ["remotion", "public"].map((dir) => path.join(process.cwd(), dir));
let cachedBundle: { location: string; builtAt: number } | null = null;

async function newestMtime(dir: string): Promise<number> {
  let newest = 0;
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) newest = Math.max(newest, await newestMtime(full));
    else newest = Math.max(newest, (await fs.stat(full)).mtimeMs);
  }
  return newest;
}

async function getBundle(jobId: string): Promise<string> {
  const sourcesChanged = Math.max(...(await Promise.all(BUNDLE_SOURCES.map(newestMtime))));
  if (cachedBundle && sourcesChanged < cachedBundle.builtAt) {
    console.log(`[worker] reusing Remotion bundle for job ${jobId}`);
    return cachedBundle.location;
  }
  console.log(`[worker] bundling Remotion project for job ${jobId}`);
  const builtAt = Date.now();
  const location = await bundle({ entryPoint: path.join(process.cwd(), "remotion", "index.ts") });
  cachedBundle = { location, builtAt };
  return location;
}

interface ClaimResponse {
  render_job_id: string;
  session_id: string;
  storyboard: Record<string, unknown>;
  media: { id: string; media_type: string; download_url: string; thumbnail_url?: string | null; captured_at_local: string | null }[];
  statistics: Record<string, unknown>;
  callback_token: string;
}

function backendUrl(p: string): string {
  return `${BACKEND_BASE_URL}${API_PREFIX}${p}`;
}

async function backendFetch(p: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(backendUrl(p), {
    ...init,
    headers: { ...(init.headers ?? {}), "X-Internal-Token": INTERNAL_TOKEN },
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`backend ${init.method ?? "GET"} ${p} -> ${res.status}: ${body}`);
  }
  return res;
}

function absoluteMediaUrl(maybeRelative: string): string {
  return maybeRelative.startsWith("http") ? maybeRelative : `${BACKEND_BASE_URL}${maybeRelative}`;
}

async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}

async function reportProgress(jobId: string, progress: number): Promise<void> {
  await backendFetch(`/renders/${jobId}/progress?progress=${encodeURIComponent(progress)}`, { method: "POST" }).catch(
    (err) => console.warn(`[worker] progress report failed for ${jobId}:`, err)
  );
}

async function reportFailure(jobId: string, errorCode: string, errorMessage: string): Promise<void> {
  const qs = `error_code=${encodeURIComponent(errorCode)}&error_message=${encodeURIComponent(errorMessage)}`;
  await backendFetch(`/renders/${jobId}/fail?${qs}`, { method: "POST" }).catch((err) =>
    console.error(`[worker] failure report itself failed for ${jobId}:`, err)
  );
}

const SPOTIFY_COVER = /^https:\/\/i\.scdn\.co\/image\/[A-Za-z0-9]+$/;

/**
 * The soundtrack card shows the Spotify album cover. Fetch it once here and
 * hand Remotion a data: URL, so a slow or failed CDN request can't fail the
 * whole render: on any error the card falls back to its cover-less design.
 */
async function inlineSoundtrackCover(storyboard: Record<string, unknown>, jobId: string): Promise<Record<string, unknown>> {
  const soundtrack = storyboard.soundtrack as { imageUrl?: string | null } | null | undefined;
  const url = soundtrack?.imageUrl;
  if (!soundtrack || !url) return storyboard;
  let imageUrl: string | null = null;
  try {
    if (!SPOTIFY_COVER.test(url)) throw new Error("unexpected cover host");
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.startsWith("image/")) throw new Error(`cover fetch failed (${response.status})`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > 5_000_000) throw new Error("cover too large");
    imageUrl = `data:${type};base64,${bytes.toString("base64")}`;
  } catch (err) {
    console.warn(`[worker] soundtrack cover unavailable for job ${jobId}, rendering without it:`, err);
  }
  return { ...storyboard, soundtrack: { ...soundtrack, imageUrl } };
}

// What the status page reports (see startStatusServer).
const status = {
  startedAt: new Date().toISOString(),
  currentJob: null as string | null,
  jobsCompleted: 0,
  jobsFailed: 0,
  lastJobAt: null as string | null,
  lastPollAt: null as string | null,
  lastPollError: null as string | null,
};

/**
 * A tiny web page, on only when PORT is set. Hosts such as Hugging Face
 * Spaces expect every app to answer on a port, and visiting the page (or the
 * backend pinging it) is what keeps a free Space from going to sleep. It shows
 * no job details beyond ids, and never the backend's address or token.
 */
function startStatusServer(): void {
  const port = Number(process.env.PORT);
  if (!port) return;
  http
    .createServer((req, res) => {
      const healthy = !status.lastPollError;
      const body = {
        service: "yearwrapped-render-worker",
        healthy,
        busy: status.currentJob !== null,
        ...status,
        uptimeSeconds: Math.round(process.uptime()),
      };
      if (req.url?.startsWith("/health")) {
        res.writeHead(healthy ? 200 : 503, { "Content-Type": "application/json" });
        res.end(JSON.stringify(body));
        return;
      }
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        `<!doctype html><meta name=viewport content="width=device-width"><title>YearWrapped render worker</title>` +
          `<body style="font:15px system-ui;max-width:560px;margin:40px auto;padding:0 16px">` +
          `<h1 style="font-size:20px">YearWrapped render worker</h1>` +
          `<p>${healthy ? "Running and connected to the backend." : "Running, but it can't reach the backend: " + escapeHtml(status.lastPollError ?? "")}</p>` +
          `<p>${status.currentJob ? "Rendering a movie now." : "Waiting for the next movie."} ` +
          `Movies made since start: ${status.jobsCompleted} (failed: ${status.jobsFailed}).</p>` +
          `<p style="color:#666">Started ${status.startedAt}. Last movie: ${status.lastJobAt ?? "none yet"}.</p></body>`
      );
    })
    .listen(port, "0.0.0.0", () => console.log(`[worker] status page on port ${port}`));
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

async function processJob(jobId: string): Promise<void> {
  console.log(`[worker] claiming job ${jobId}`);
  status.currentJob = jobId;
  const claimRes = await backendFetch(`/renders/${jobId}/claim?worker_id=${encodeURIComponent(WORKER_ID)}`, { method: "POST" });
  const claim = (await claimRes.json()) as ClaimResponse;

  try {
    await reportProgress(jobId, 0.05);

    // Photos and videos, plus the person's own soundtrack file if they
    // uploaded one (mixed into the movie). Other audio never plays.
    const ownAudioId = (claim.storyboard as { soundtrack?: { audioAssetId?: string | null } | null }).soundtrack?.audioAssetId;
    const media = claim.media
      .filter((m) => m.media_type !== "audio" || (ownAudioId && m.id === ownAudioId))
      .map((m) => ({
        id: m.id,
        mediaType: m.media_type as "image" | "video" | "audio",
        url: absoluteMediaUrl(m.download_url),
        thumbnailUrl: m.thumbnail_url ? absoluteMediaUrl(m.thumbnail_url) : null,
        capturedAt: m.captured_at_local,
      }));

    const bundleLocation = await getBundle(jobId);

    const audioPath = path.join(process.cwd(), "public", "audio", `${claim.storyboard.theme}.mp3`);
    const musicEnabled = await fs
      .access(audioPath)
      .then(() => true)
      .catch(() => false);
    if (!musicEnabled) {
      console.log(`[worker] no audio file at ${audioPath} — rendering job ${jobId} without music`);
    }

    const storyboard = await inlineSoundtrackCover(claim.storyboard, jobId);
    const inputProps = { storyboard, media, statistics: claim.statistics, musicEnabled };
    const browser = await getBrowser();
    const composition = await selectComposition({
      serveUrl: bundleLocation,
      id: "YearWrappedMovie",
      inputProps,
      puppeteerInstance: browser,
      timeoutInMilliseconds: DELAY_TIMEOUT_MS,
    });

    await reportProgress(jobId, 0.2);

    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "yearwrapped-render-"));
    const rawOutput = path.join(tmpDir, "raw.mp4");

    const timeoutMs = renderTimeoutMs(composition.durationInFrames);
    console.log(
      `[worker] rendering ${composition.durationInFrames} frames for job ${jobId} (limit ${Math.round(timeoutMs / 1000)}s, ${RENDER_CONCURRENCY} tabs, gl ${RENDER_GL || "default"})`
    );
    const renderStarted = Date.now();
    // A timeout must actually stop Remotion, not just stop waiting for it.
    const { cancelSignal, cancel } = makeCancelSignal();
    let lastSent = 0;
    await withTimeout(
      renderMedia({
        composition,
        cancelSignal,
        concurrency: RENDER_CONCURRENCY,
        puppeteerInstance: browser,
        chromiumOptions: RENDER_GL ? { gl: RENDER_GL } : {},
        x264Preset: X264_PRESET,
        crf: RENDER_CRF,
        serveUrl: bundleLocation,
        codec: "h264",
        outputLocation: rawOutput,
        inputProps,
        timeoutInMilliseconds: DELAY_TIMEOUT_MS,
        // Remotion calls this for nearly every frame: send at most one update
        // per whole percent (each one is a database write on the backend).
        onProgress: ({ progress }) => {
          const overall = 0.2 + progress * 0.6;
          if (overall - lastSent < 0.01 && progress < 1) return;
          lastSent = overall;
          void reportProgress(jobId, overall);
        },
      }),
      timeoutMs,
      `render job ${jobId}`
    ).catch((err) => {
      cancel();
      throw err;
    });

    const renderSeconds = (Date.now() - renderStarted) / 1000;
    console.log(
      `[worker] rendered job ${jobId} in ${renderSeconds.toFixed(1)}s (${(composition.durationInFrames / renderSeconds).toFixed(2)} fps)`
    );
    await reportProgress(jobId, 0.85);

    const processedOutput = path.join(tmpDir, "final.mp4");
    // Remotion already wrote H.264 + AAC: only move the index to the front so
    // the video starts playing before it has fully downloaded. Copying the
    // streams takes well under a second; re-encoding took as long again.
    console.log(`[worker] post-processing (faststart, no re-encode) for job ${jobId}`);
    await new Promise<void>((resolve, reject) => {
      ffmpeg(rawOutput)
        .outputOptions(["-c", "copy", "-movflags", "+faststart"])
        .on("error", reject)
        .on("end", () => resolve())
        .save(processedOutput);
    });

    const finalBytes = await fs.readFile(processedOutput);
    console.log(`[worker] uploading ${finalBytes.byteLength} bytes for job ${jobId}`);
    await backendFetch(`/renders/${jobId}/upload-output`, {
      method: "POST",
      body: finalBytes,
      headers: { "Content-Type": "application/octet-stream" },
    });

    await fs.rm(tmpDir, { recursive: true, force: true });
    console.log(`[worker] job ${jobId} completed`);
    status.jobsCompleted++;
  } catch (err) {
    status.jobsFailed++;
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[worker] job ${jobId} failed:`, message);
    // A crashed or stuck Chrome would fail every later job: start fresh.
    await dropBrowser();
    await reportFailure(jobId, "render_failed", message);
  } finally {
    status.currentJob = null;
    status.lastJobAt = new Date().toISOString();
  }
}

async function pollOnce(): Promise<boolean> {
  let data: { job: { id: string } | null };
  try {
    const res = await backendFetch("/renders/queue/next");
    data = (await res.json()) as { job: { id: string } | null };
    status.lastPollError = null;
  } catch (err) {
    status.lastPollError = err instanceof Error ? err.message : String(err);
    throw err;
  } finally {
    status.lastPollAt = new Date().toISOString();
  }
  if (!data.job) return false;
  await processJob(data.job.id);
  return true;
}

async function main() {
  const once = process.argv.includes("--once");
  console.log(`[worker] starting (mode: ${once ? "single job" : "continuous poll"}, backend: ${BACKEND_BASE_URL})`);
  if (!once) startStatusServer();

  if (once) {
    const handled = await pollOnce();
    if (!handled) console.log("[worker] no queued jobs");
    return;
  }

  // Simple single-concurrency poller: at most one render in flight, matching
  // the PRD's "concurrency limits" requirement for this build. Scale out by
  // running multiple worker containers rather than adding in-process
  // concurrency, so each still renders one job at a time (CPU/GPU-heavy).
  for (;;) {
    const handled = await pollOnce().catch((err) => {
      console.error("[worker] poll error:", err);
      return false;
    });
    if (!handled) await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
  }
}

main().catch((err) => {
  console.error("[worker] fatal error:", err);
  process.exit(1);
});
