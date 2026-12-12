export const THEMES = ["cinematic", "beautiful_chaos", "nostalgic", "minimal"] as const;
export type ThemeId = (typeof THEMES)[number];

export const THEME_LABELS: Record<ThemeId, string> = {
  cinematic: "Cinematic",
  beautiful_chaos: "Beautiful Chaos",
  nostalgic: "Nostalgic",
  minimal: "Minimal",
};

export const THEME_DESCRIPTIONS: Record<ThemeId, string> = {
  cinematic: "Dramatic type, film grain, rich color, cinematic transitions.",
  beautiful_chaos: "Playful color, energetic motion, humorous captions.",
  nostalgic: "Warm color, scrapbook aesthetic, handwritten type, soft transitions.",
  minimal: "Clean type, muted palette, understated motion.",
};

export const GENRES = [
  "comedy",
  "rom_com",
  "adventure",
  "survival_documentary",
  "drama",
  "comeback_story",
  "absolute_chaos",
  "a_little_bit_of_everything",
] as const;
export type Genre = (typeof GENRES)[number];

export const GENRE_LABELS: Record<Genre, string> = {
  comedy: "Comedy",
  rom_com: "Romantic Comedy",
  adventure: "Adventure",
  survival_documentary: "Survival Documentary",
  drama: "Drama",
  comeback_story: "The Comeback Story",
  absolute_chaos: "Absolute Chaos",
  a_little_bit_of_everything: "A Little Bit of Everything",
};

/** Default theme suggested from the user's chosen "genre of your year". User can override. */
export const GENRE_TO_THEME: Record<Genre, ThemeId> = {
  comedy: "beautiful_chaos",
  rom_com: "nostalgic",
  adventure: "cinematic",
  survival_documentary: "cinematic",
  drama: "cinematic",
  comeback_story: "cinematic",
  absolute_chaos: "beautiful_chaos",
  a_little_bit_of_everything: "nostalgic",
};

/** Maps the genre chapter's choice to the storyboard contract's `tone` enum (packages/contracts/storyboard.schema.json). */
export const GENRE_TO_TONE: Record<Genre, string> = {
  comedy: "comedy",
  rom_com: "romantic",
  adventure: "adventure",
  survival_documentary: "drama",
  drama: "drama",
  comeback_story: "comeback",
  absolute_chaos: "chaos",
  a_little_bit_of_everything: "mixed",
};
