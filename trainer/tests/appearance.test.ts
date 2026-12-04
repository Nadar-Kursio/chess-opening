import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  APPEARANCE_SCRIPT,
  DEFAULT_APPEARANCE,
  THEME_COLOR,
  appearanceCookies,
  readAppearance,
  resolveTheme,
} from '../src/lib/appearance.ts';

test('cookies are read with defaults for anything missing or unknown', () => {
  const jar: Record<string, string> = { theme: 'dark', board: 'walnut', pieces: 'comic-sans' };
  assert.deepEqual(readAppearance((n) => jar[n]), { theme: 'dark', board: 'walnut', pieces: 'chessnut' });
  assert.deepEqual(readAppearance(() => undefined), DEFAULT_APPEARANCE);
});

test('a default is stored as no cookie', () => {
  const cookies = appearanceCookies({ theme: 'system', board: 'ice', pieces: 'chessnut' });
  assert.ok(cookies.includes('theme=;path=/;max-age=0;samesite=lax'));
  assert.ok(cookies.some((c) => c.startsWith('board=ice;') && c.includes('max-age=31536000')));
  assert.ok(cookies.includes('pieces=;path=/;max-age=0;samesite=lax'));
});

test('System follows the device; a choice overrides it', () => {
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
});

/** Runs the head script against a fake page and returns the root's attributes. */
function runScript(cookie: string, osDark: boolean) {
  const attrs: Record<string, string> = {};
  const listeners: (() => void)[] = [];
  const media = { matches: osDark, addEventListener: (_: string, fn: () => void) => listeners.push(fn) };
  const document = { cookie, documentElement: { setAttribute: (k: string, v: string) => (attrs[k] = v) } };
  new Function('document', 'matchMedia', APPEARANCE_SCRIPT)(document, () => media);
  return { attrs, media, listeners };
}

test('the head script sets the scheme and board before paint, and follows the OS on System', () => {
  assert.deepEqual(runScript('', true).attrs, { 'data-theme': 'dark' });
  assert.deepEqual(runScript('tz=UTC; theme=light; board=night', true).attrs, {
    'data-theme': 'light',
    'data-board': 'night',
  });
  assert.deepEqual(runScript('board=clubhouse; theme=bogus', false).attrs, { 'data-theme': 'light' });

  const page = runScript('', false);
  page.media.matches = true;
  for (const fn of page.listeners) fn();
  assert.equal(page.attrs['data-theme'], 'dark');
});

test('the browser chrome colour is the header felt in each scheme', () => {
  const css = readFileSync(new URL('../src/app/tokens.css', import.meta.url), 'utf8');
  const brands = [...css.matchAll(/^\s*--brand:\s*(#[0-9a-f]+);/gm)].map((m) => m[1]);
  assert.deepEqual(brands, [THEME_COLOR.light, THEME_COLOR.dark]);
});
