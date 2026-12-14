import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { isListed } from '../src/lib/admin/allowlist.ts';
import {
  DAILY_LIMIT,
  FeedbackForm,
  MESSAGE_MAX,
  SCREENSHOT_DAY_BUDGET,
  SCREENSHOT_MAX_BYTES,
  buildContext,
  checkScreenshot,
  fenOf,
  formFields,
  placeOf,
  preview,
  screenshotFits,
  sendsLeft,
  sitePath,
  sniffImage,
  waitWords,
} from '../src/lib/feedback.ts';

const START = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
const form = (fields: Record<string, string>) => ({ kind: 'bug', message: 'The board froze', path: '/', ...fields });

test('a message is required, trimmed, cleared of NULs and capped', () => {
  assert.equal(FeedbackForm.parse(form({ message: '  It froze\u0000 \n' })).message, 'It froze');
  assert.equal(FeedbackForm.safeParse(form({ message: '   ' })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ message: '\u0000' })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ message: 'x'.repeat(MESSAGE_MAX) })).success, true);
  assert.equal(FeedbackForm.safeParse(form({ message: 'x'.repeat(MESSAGE_MAX + 1) })).success, false);
});

test('the kind is one of four, and the page fields hold to their shapes', () => {
  for (const kind of ['bug', 'idea', 'content', 'other']) assert.equal(FeedbackForm.safeParse(form({ kind })).success, true);
  assert.equal(FeedbackForm.safeParse(form({ kind: 'praise' })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ path: 'https://evil.test/' })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ path: '//evil.test/x' })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ path: '/\\evil.test' })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ url: 'javascript:alert(1)' })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ url: 'https://chesslab.dev/\tx' })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ url: 'https://chesslab.dev/recall' })).success, true);
  assert.equal(FeedbackForm.safeParse(form({ board: START })).success, true);
  assert.equal(FeedbackForm.safeParse(form({ board: `${START}x` })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ board: START.replace('r', 'x') })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ scheme: 'sepia' })).success, false);
  assert.equal(FeedbackForm.safeParse(form({ width: '-3' })).success, false);
  const parsed = FeedbackForm.parse(form({ width: '390', height: '664', dpr: '3', scheme: 'dark' }));
  assert.deepEqual([parsed.width, parsed.height, parsed.dpr, parsed.scheme], [390, 664, 3, 'dark']);
});

test('a path is a link only when it stays on this site', () => {
  // The URL parser drops tabs and newlines, so each of these would otherwise lead to evil.test.
  for (const path of ['/\t/evil.test/x', '/\n/evil.test/x', '/\r/evil.test/x', '/\r\n/evil.test', '//evil.test', '/\\evil.test']) {
    assert.equal(sitePath(path), null, JSON.stringify(path));
    assert.equal(FeedbackForm.safeParse(form({ path })).success, false, JSON.stringify(path));
  }
  assert.equal(sitePath('/x\u0000'), null);
  assert.equal(FeedbackForm.parse(form({ path: '/x\u0000' })).path, '/x', 'a NUL is cleaned out before the check');
  assert.equal(sitePath('https://evil.test/'), null);
  assert.equal(sitePath('/openings/london/main/learn?ply=5'), '/openings/london/main/learn?ply=5');
  assert.equal(sitePath('/a/../b'), '/b');
});

test('NULs and lone surrogates are cleaned from every text field, so what is stored is valid jsonb', () => {
  const lone = '\ud800';
  const fields = FeedbackForm.parse(
    form({ message: `It froze${lone}\u0000 there`, title: `Learn\u0000 ${lone}x`, path: `/recall/session?course=lon%00don&chapter=${lone}`, url: `https://chesslab.dev/${lone}` }),
  );
  assert.equal(fields.message, 'It froze\ufffd there');
  assert.equal(fields.title, 'Learn \ufffdx');
  const context = buildContext(fields, { userAgent: `UA${lone}` }, { course: () => null, chapter: () => null });
  const stored = JSON.stringify(context);
  assert.doesNotMatch(stored, /\\u0000|\\ud[89a-f]/i, stored);
  assert.equal(context.course, undefined, 'a course id decoded into a NUL is left out');
  assert.deepEqual(placeOf('/openings/a%00b/main'), { course: 'a%00b', chapter: 'main' });
});

test('empty form fields read as missing, and files are not text fields', () => {
  const data = new FormData();
  data.set('kind', 'idea');
  data.set('title', '');
  data.set('screenshot', new Blob(['x']), 'a.webp');
  assert.deepEqual(formFields(data), { kind: 'idea' });
});

test('a screenshot is judged by its bytes, its declared type and its size', () => {
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50, 0]);
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
  const html = new TextEncoder().encode('<svg onload="alert(1)">');
  assert.equal(sniffImage(webp), 'image/webp');
  assert.equal(sniffImage(jpeg), 'image/jpeg');
  assert.equal(sniffImage(png), 'image/png');
  assert.equal(sniffImage(html), null);
  const refusal = (declared: string, bytes: Uint8Array) => {
    const checked = checkScreenshot(declared, bytes);
    return 'error' in checked ? checked.status : null;
  };
  assert.deepEqual(checkScreenshot('image/webp', webp), { mime: 'image/webp' });
  assert.equal(refusal('image/png', webp), 415);
  assert.equal(refusal('image/svg+xml', html), 415);
  assert.equal(SCREENSHOT_MAX_BYTES, 512 * 1024, 'the migration checks the same cap');
  const huge = new Uint8Array(SCREENSHOT_MAX_BYTES + 1);
  huge.set(jpeg);
  assert.equal(refusal('image/jpeg', huge), 413);
});

test('twenty sends in any 24 hours, and the next frees up a day after the oldest of them', () => {
  const now = new Date('2026-12-14T12:00:00Z');
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
  assert.deepEqual(sendsLeft([], now), { left: DAILY_LIMIT, freeAt: null });
  const nineteen = Array.from({ length: DAILY_LIMIT - 1 }, (_, i) => ago(i + 1));
  assert.equal(sendsLeft(nineteen, now).left, 1);
  // Twenty sends, the oldest 10 hours ago: the next is free 14 hours from now.
  const twenty = [...nineteen, ago(600)];
  assert.deepEqual(sendsLeft(twenty, now), { left: 0, freeAt: new Date(now.getTime() + 14 * 60 * 60_000) });
  // A send from yesterday no longer counts.
  assert.equal(sendsLeft([...nineteen, ago(24 * 60 + 1)], now).left, 1);
  assert.equal(screenshotFits(SCREENSHOT_DAY_BUDGET - 100, 100), true);
  assert.equal(screenshotFits(SCREENSHOT_DAY_BUDGET - 100, 101), false);
  assert.equal(waitWords(new Date(now.getTime() + 14 * 60 * 60_000), now), 'in 14 hours');
  assert.equal(screenshotFits(SCREENSHOT_DAY_BUDGET - 100, 100), true);
  assert.equal(screenshotFits(SCREENSHOT_DAY_BUDGET - 100, 101), false);
  assert.equal(waitWords(new Date(now.getTime() + 25 * 60_000), now), 'in 25 minutes');
  assert.equal(screenshotFits(SCREENSHOT_DAY_BUDGET - 100, 100), true);
  assert.equal(screenshotFits(SCREENSHOT_DAY_BUDGET - 100, 101), false);
  assert.equal(waitWords(new Date(now.getTime() + 61 * 60_000), now), 'in 2 hours');
  assert.equal(screenshotFits(SCREENSHOT_DAY_BUDGET - 100, 100), true);
  assert.equal(screenshotFits(SCREENSHOT_DAY_BUDGET - 100, 101), false);
  assert.equal(waitWords(new Date(now.getTime() + 20_000), now), 'in a minute');
});

test('a path names its course, chapter and step', () => {
  assert.deepEqual(placeOf('/openings/london/main/drill'), { course: 'london', chapter: 'main', step: 'drill' });
  assert.deepEqual(placeOf('/openings/london/main/learn?ply=5'), { course: 'london', chapter: 'main', step: 'learn' });
  assert.deepEqual(placeOf('/openings/london'), { course: 'london' });
  assert.deepEqual(placeOf('/openings/london/checkpoint/2'), { course: 'london', mode: 'checkpoint', unit: '2' });
  assert.deepEqual(placeOf('/openings/london/practice'), { course: 'london', mode: 'practice' });
  assert.deepEqual(placeOf('/play/spar/vienna'), { course: 'vienna', mode: 'spar' });
  assert.deepEqual(placeOf('/recall/session?course=london&chapter=main'), { mode: 'recall', course: 'london', chapter: 'main' });
  assert.deepEqual(placeOf('/recall'), { mode: 'recall' });
  assert.deepEqual(placeOf('/stats'), {});
  assert.deepEqual(placeOf('/openings/%E0%A4%A'), { course: '%E0%A4%A' });
});

test('the board becomes a FEN', () => {
  assert.equal(fenOf(START, 'w'), 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w');
  const e4 = 'rnbqkbnrpppppppp....................P...........PPPP.PPPRNBQKBNR';
  assert.equal(fenOf(e4, 'b'), 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b');
  assert.equal(fenOf(e4), 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR');
});

test('the stored context names the course and chapter only when the course knows them', () => {
  const names = {
    course: (id: string) => (id === 'london' ? 'The London' : null),
    chapter: (_course: string, slug: string) => (slug === 'main' ? 'Main line' : null),
  };
  const fields = FeedbackForm.parse(form({ path: '/openings/london/main/drill', board: START, toMove: 'w', width: '390', height: '664', scheme: 'dark' }));
  assert.deepEqual(buildContext(fields, { userAgent: 'UA', commit: 'abc1234' }, names), {
    path: '/openings/london/main/drill',
    course: { id: 'london', name: 'The London' },
    chapter: { slug: 'main', name: 'Main line' },
    step: 'drill',
    board: START,
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w',
    viewport: { width: 390, height: 664 },
    scheme: 'dark',
    userAgent: 'UA',
    commit: 'abc1234',
  });
  const unknown = buildContext(FeedbackForm.parse(form({ path: '/openings/nope/main/drill' })), {}, names);
  assert.deepEqual([unknown.course, unknown.chapter], [{ id: 'nope', name: null }, { slug: 'main', name: null }]);
});

test('a preview is one line, cut at a word', () => {
  assert.equal(preview('Two\n\nlines'), 'Two lines');
  assert.equal(preview('The knight on f3 vanished after I played e4, and then', 40), 'The knight on f3 vanished after I…');
});

test('admin feedback is gated: only listed ids, and every page, route and action checks for itself', () => {
  assert.equal(isListed('admin-1', 'admin-1,admin-2'), true);
  assert.equal(isListed('learner', 'admin-1,admin-2'), false);
  assert.equal(isListed('learner', undefined), false);
  const app = path.join(import.meta.dirname, '../src/app');
  const files = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  const gated = [...files(path.join(app, '(app)/admin')), ...files(path.join(app, 'api/admin'))].filter((f) => /(page|route)\.tsx?$/.test(f));
  assert.ok(gated.some((f) => f.includes('feedback')), 'the feedback pages are among them');
  for (const file of gated) {
    assert.match(readFileSync(file, 'utf8'), /await requireAdmin\(/, `${path.relative(app, file)} must call requireAdmin`);
  }
  const actions = readFileSync(path.join(app, 'feedback-actions.ts'), 'utf8');
  const bodies = [...actions.matchAll(/export async function \w+\([^)]*\) \{([^]*?)\n\}/g)].map((m) => m[1]);
  assert.ok(bodies.length);
  for (const body of bodies) assert.match(body, /^\s*await requireAdmin\(/, 'each feedback action checks for an admin first');
});
