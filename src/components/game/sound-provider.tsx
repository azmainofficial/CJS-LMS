"use client";

import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { playGameSfx, type GameSfxName } from "@/lib/game-sfx";

const STORAGE_KEY = "cj_lms_muted";

type SoundContextValue = {
  muted: boolean;
  toggleMute: () => void;
  play: (name: GameSfxName) => void;
};

const SoundContext = createContext<SoundContextValue>({
  muted: false,
  toggleMute: () => {},
  play: () => {},
});

const listeners = new Set<() => void>();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

function getSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function getServerSnapshot(): boolean {
  return false;
}

export function GameSoundProvider({ children }: { children: ReactNode }) {
  const muted = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggleMute = useCallback(() => {
    const next = !getSnapshot();
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      // Ignore storage errors in private mode
    }
    for (const cb of listeners) cb();
    if (!next) {
      playGameSfx("chirp");
    }
  }, []);

  const play = useCallback(
    (name: GameSfxName) => {
      if (muted) return;
      playGameSfx(name);
    },
    [muted],
  );

  return (
    <SoundContext.Provider value={{ muted, toggleMute, play }}>
      {children}
    </SoundContext.Provider>
  );
}

export function useGameSound() {
  return useContext(SoundContext);
}
