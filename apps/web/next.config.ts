import path from "node:path";
import type { NextConfig } from "next";

// The movie itself lives in services/renderer/remotion (one composition for
// the MP4 and for the in-browser player), so Turbopack's root is the repo.
// Its imports must use this app's copies: two copies of remotion would break
// the Player.
const repoRoot = path.join(__dirname, "..", "..");

// Where /api/v1/* is forwarded (see lib/api-client.ts): the backend, e.g.
// https://yearwrapped-api.onrender.com. Read when the site is built/started.
const apiProxyTarget = (process.env.API_PROXY_TARGET ?? "http://localhost:8000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    // Forwarded /api/v1 requests may wait this long (default 30 s): Render's
    // free backend takes about a minute to wake up after sleeping.
    proxyTimeout: 120_000,
    // Forwarded uploads are cut at 10 MB by default. With local storage the
    // finished movie (up to ~45 MB, lib/browserRender.ts) is uploaded through
    // /api/v1; on the live site uploads go straight to Supabase instead.
    proxyClientMaxBodySize: "60mb",
  },
  async rewrites() {
    return [{ source: "/api/v1/:path*", destination: `${apiProxyTarget}/api/v1/:path*` }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: repoRoot,
    resolveAlias: {
      remotion: "./node_modules/remotion",
      "@remotion/fonts": "./node_modules/@remotion/fonts",
      "@remotion/media": "./node_modules/@remotion/media",
    },
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
