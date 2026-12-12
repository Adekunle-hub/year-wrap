import localFont from "next/font/local";

// The same typefaces the rendered movie uses (services/renderer/public/fonts),
// so the landing-page sample frames look like the real film. All OFL.
export const movieDisplay = localFont({
  src: "./anton-latin-400-normal.woff2",
  variable: "--font-movie-display",
  display: "swap",
  preload: false, // only used by the sample frames below the fold
});

export const movieSerif = localFont({
  src: "./instrument-serif-latin-400-italic.woff2",
  style: "italic",
  variable: "--font-movie-serif",
  display: "swap",
  preload: false, // only used by the sample frames below the fold
});

export const movieSans = localFont({
  src: [
    { path: "./space-grotesk-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./space-grotesk-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-movie-sans",
  display: "swap",
  preload: false, // only used by the sample frames below the fold
});
