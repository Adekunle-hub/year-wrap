"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Genre, ThemeId } from "@/lib/theme";
import type { Soundtrack } from "@/lib/types";

interface JourneyState {
  sessionId: string | null;
  firstName: string;
  genre: Genre | null;
  /** Free-text genre the person typed instead of picking one. */
  customGenre: string;
  emojis: string[];
  /** Song of the year picked from Spotify (saved as the "soundtrack" answer). */
  soundtrack: Soundtrack | null;
  theme: ThemeId | null;
  chapterIndex: number;

  setSessionId: (id: string) => void;
  setFirstName: (name: string) => void;
  setGenre: (genre: Genre | null) => void;
  setCustomGenre: (customGenre: string) => void;
  setEmojis: (emojis: string[]) => void;
  setSoundtrack: (soundtrack: Soundtrack | null) => void;
  setTheme: (theme: ThemeId) => void;
  setChapterIndex: (i: number) => void;
  reset: () => void;
}

export const useJourneyStore = create<JourneyState>()(
  persist(
    (set) => ({
      sessionId: null,
      firstName: "",
      genre: null,
      customGenre: "",
      emojis: [],
      soundtrack: null,
      theme: null,
      chapterIndex: 0,

      setSessionId: (id) => set({ sessionId: id }),
      setFirstName: (firstName) => set({ firstName }),
      setGenre: (genre) => set({ genre }),
      setCustomGenre: (customGenre) => set({ customGenre }),
      setEmojis: (emojis) => set({ emojis }),
      setSoundtrack: (soundtrack) => set({ soundtrack }),
      setTheme: (theme) => set({ theme }),
      setChapterIndex: (chapterIndex) => set({ chapterIndex }),
      reset: () =>
        set({ sessionId: null, firstName: "", genre: null, customGenre: "", emojis: [], soundtrack: null, theme: null, chapterIndex: 0 }),
    }),
    { name: "yearwrapped-journey" }
  )
);
