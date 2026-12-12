import type { ThemeId } from "./types";

export interface SceneTheme {
  ink: string;
  paper: string;
  text: string;
  textMuted: string;
  accent: string;
  accentStrong: string;
  displayFont: string;
  sansFont: string;
  grain: number;
}

export const SCENE_THEMES: Record<ThemeId, SceneTheme> = {
  cinematic: {
    ink: "#08080a",
    paper: "#f5f1e8",
    text: "#f4f4f2",
    textMuted: "#9a9a94",
    accent: "#f5b942",
    accentStrong: "#ffcf6b",
    displayFont: "'Fraunces', 'Georgia', serif",
    sansFont: "'Inter', sans-serif",
    grain: 0.09,
  },
  beautiful_chaos: {
    ink: "#120a1a",
    paper: "#fdf3ff",
    text: "#ffffff",
    textMuted: "#cbb8e0",
    accent: "#ff5fa2",
    accentStrong: "#7df9ff",
    displayFont: "'Fraunces', 'Georgia', serif",
    sansFont: "'Inter', sans-serif",
    grain: 0.03,
  },
  nostalgic: {
    ink: "#1b140d",
    paper: "#f4e9d8",
    text: "#f6ede0",
    textMuted: "#c7b79c",
    accent: "#d98a3d",
    accentStrong: "#e8b05f",
    displayFont: "'Caveat', 'Georgia', cursive",
    sansFont: "'Inter', sans-serif",
    grain: 0.14,
  },
  minimal: {
    ink: "#0e0e10",
    paper: "#fafafa",
    text: "#f2f2f2",
    textMuted: "#8a8a8a",
    accent: "#e4e4e4",
    accentStrong: "#ffffff",
    displayFont: "'Inter', sans-serif",
    sansFont: "'Inter', sans-serif",
    grain: 0.02,
  },
};

export function getSceneTheme(theme: ThemeId): SceneTheme {
  return SCENE_THEMES[theme] ?? SCENE_THEMES.cinematic;
}
