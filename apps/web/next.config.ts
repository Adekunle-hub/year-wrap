import path from "node:path";
import type { NextConfig } from "next";

// The movie itself lives in services/renderer/remotion (one composition for
// the MP4 and for the in-browser player), so Turbopack's root is the repo.
// Its imports must use this app's copies: two copies of remotion would break
// the Player.
const repoRoot = path.join(__dirname, "..", "..");

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    root: repoRoot,
    resolveAlias: {
      remotion: "./node_modules/remotion",
      "@remotion/fonts": "./node_modules/@remotion/fonts",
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
