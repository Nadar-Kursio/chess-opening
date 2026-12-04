'use client';

import { createContext, useContext, useLayoutEffect, useState } from 'react';
import {
  DEFAULT_APPEARANCE,
  THEME_COLOR,
  appearanceCookies,
  resolveTheme,
  type Appearance,
} from '@/lib/appearance';

const AppearanceContext = createContext<{ appearance: Appearance; setAppearance: (next: Appearance) => void }>({
  appearance: DEFAULT_APPEARANCE,
  setAppearance: () => {},
});

/** Holds the learner's appearance for the page, from the cookies the server read, and applies a
    change at once: the root's attributes, the cookies, and every board's pieces. */
export function AppearanceProvider({ initial, children }: { initial: Appearance; children: React.ReactNode }) {
  const [appearance, setState] = useState(initial);

  // The head script set these before paint; this re-applies them after a change, and after the
  // development remount that resets <html> to the attributes React manages.
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolveTheme(appearance.theme, matchMedia('(prefers-color-scheme: dark)').matches);
    if (appearance.board === DEFAULT_APPEARANCE.board) delete root.dataset.board;
    else root.dataset.board = appearance.board;
  }, [appearance.theme, appearance.board]);

  const setAppearance = (next: Appearance) => {
    for (const cookie of appearanceCookies(next)) document.cookie = cookie;
    setState(next);
  };

  return (
    <AppearanceContext value={{ appearance, setAppearance }}>
      {appearance.theme === 'system' ? (
        <>
          <meta name="theme-color" media="(prefers-color-scheme: light)" content={THEME_COLOR.light} />
          <meta name="theme-color" media="(prefers-color-scheme: dark)" content={THEME_COLOR.dark} />
        </>
      ) : (
        <meta name="theme-color" content={THEME_COLOR[appearance.theme]} />
      )}
      {children}
    </AppearanceContext>
  );
}

export function useAppearance() {
  return useContext(AppearanceContext);
}

export function usePieceSet() {
  return useContext(AppearanceContext).appearance.pieces;
}
