import { DEFAULT_PIECE_SET, PIECE_SETS, type PieceSet } from './pieces.ts';

/* How the app looks on this device: colour scheme, board and pieces. Kept in cookies, not the
   database, so the server renders the right pieces and the script below sets the colours before
   the first paint, on every page including sign-in. */

export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const BOARDS = ['clubhouse', 'classic', 'walnut', 'ice', 'night'] as const;
export type BoardTheme = (typeof BOARDS)[number];

export interface Appearance {
  theme: Theme;
  board: BoardTheme;
  pieces: PieceSet;
}

export const DEFAULT_APPEARANCE: Appearance = { theme: 'system', board: 'clubhouse', pieces: DEFAULT_PIECE_SET };

const COOKIE_AGE = 60 * 60 * 24 * 365;

function pick<T extends string>(options: readonly T[], value: string | undefined, fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

export function readAppearance(cookie: (name: keyof Appearance) => string | undefined): Appearance {
  return {
    theme: pick(THEMES, cookie('theme'), DEFAULT_APPEARANCE.theme),
    board: pick(BOARDS, cookie('board'), DEFAULT_APPEARANCE.board),
    pieces: pick(PIECE_SETS, cookie('pieces'), DEFAULT_APPEARANCE.pieces),
  };
}

/** The `document.cookie` assignments that store `a`; a default is stored as no cookie. */
export function appearanceCookies(a: Appearance) {
  return (Object.keys(a) as (keyof Appearance)[]).map((name) =>
    a[name] === DEFAULT_APPEARANCE[name]
      ? `${name}=;path=/;max-age=0;samesite=lax`
      : `${name}=${a[name]};path=/;max-age=${COOKIE_AGE};samesite=lax`,
  );
}

export function resolveTheme(theme: Theme, osDark: boolean): 'light' | 'dark' {
  return theme === 'system' ? (osDark ? 'dark' : 'light') : theme;
}

/** The browser chrome around the page: the header's felt green in each scheme (--brand). */
export const THEME_COLOR = { light: '#0e3b2e', dark: '#123f31' } as const;

/* Runs in <head> before anything paints. It reads the cookies itself, so React never owns these
   attributes, and on System it follows the OS while the page is open. */
export const APPEARANCE_SCRIPT = `(function(){try{var d=document.documentElement,q=matchMedia('(prefers-color-scheme: dark)');function c(n){var m=document.cookie.match(new RegExp('(?:^|; )'+n+'=([^;]*)'));return m?m[1]:''}function a(){var t=c('theme');d.setAttribute('data-theme',t==='light'||t==='dark'?t:q.matches?'dark':'light')}a();q.addEventListener('change',a);var b=c('board');if(${JSON.stringify(BOARDS)}.indexOf(b)>0)d.setAttribute('data-board',b)}catch(e){}})()`;
