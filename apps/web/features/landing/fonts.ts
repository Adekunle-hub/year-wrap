import { Cinzel, Inter_Tight } from "next/font/google";

// The landing page's two typefaces: a plain grotesque for everything, and a
// capital serif used only for the big card titles.
export const cubeSans = Inter_Tight({ subsets: ["latin"], variable: "--font-cube-sans", display: "swap" });
export const cubeSerif = Cinzel({ subsets: ["latin"], variable: "--font-cube-serif", display: "swap", weight: ["400", "500"] });
