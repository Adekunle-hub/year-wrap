import React, { useEffect, useState } from "react";
import { continueRender, delayRender } from "remotion";

const GRAIN_SIZE = 120;
const GRAIN_SVG =
  "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>";

// Tiling the SVG directly made Chrome re-run the feTurbulence filter on every
// frame, which cost ~40% of render time. Rasterize it once per tab instead;
// the PNG tile looks identical.
let grainPng: Promise<string> | null = null;
let grainReady: string | null = null;

function rasterizeGrain(): Promise<string> {
  grainPng ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = GRAIN_SIZE;
        canvas.height = GRAIN_SIZE;
        canvas.getContext("2d")?.drawImage(img, 0, 0);
        grainReady = canvas.toDataURL("image/png");
      } catch {
        grainReady = GRAIN_SVG; // canvas export refused: keep the SVG tile
      }
      resolve(grainReady);
    };
    img.onerror = () => {
      grainReady = GRAIN_SVG; // fall back to the (slower) SVG tile
      resolve(grainReady);
    };
    img.src = GRAIN_SVG;
  });
  return grainPng;
}

/** Subtle film-grain overlay, intensity driven by the active theme. */
export const Grain: React.FC<{ opacity: number }> = ({ opacity }) => {
  const [tile, setTile] = useState<string | null>(grainReady);
  // Hold the frame until the grain is actually on screen (not just loaded).
  const [handle] = useState(() => (grainReady ? null : delayRender("Rasterizing film grain")));

  useEffect(() => {
    if (tile) return;
    let active = true;
    rasterizeGrain().then((url) => {
      if (active) setTile(url);
    });
    return () => {
      active = false;
    };
  }, [tile]);

  useEffect(() => {
    if (handle === null) return;
    if (tile) continueRender(handle);
    return () => {
      if (!tile) continueRender(handle); // unmounted before it loaded
    };
  }, [handle, tile]);

  if (!tile || opacity <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity,
        mixBlendMode: "overlay",
        pointerEvents: "none",
        backgroundImage: `url("${tile}")`,
        backgroundSize: `${GRAIN_SIZE}px ${GRAIN_SIZE}px`,
      }}
    />
  );
};
