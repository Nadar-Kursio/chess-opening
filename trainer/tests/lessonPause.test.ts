import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { lessonTitle, positionKey, sidelineHref, sidelineName, sidelineOf } from '../src/lib/course.ts';
import { lessonOnPage, mapAt, mapLines } from '../src/lib/courseMap.ts';
import { buildRuns, byLearned, chapterDue, courseCards, lineCards, type Due } from '../src/lib/recall.ts';
import { chaptersFirst, heldCards, lessonsOut, roundCards, type DeckCard } from '../src/lib/round.ts';
import type { Opening } from '../src/lib/types.ts';

const ROOT = process.env.CONTENT_DIR ?? path.join(import.meta.dirname, '..', 'content');
const openings = new Map<string, Opening>(
  readdirSync(path.join(ROOT, 'openings')).map((f) => {
    const op = JSON.parse(readFileSync(path.join(ROOT, 'openings', f), 'utf8')) as Opening;
    return [op.id, op];
  }),
);
/** The London with its generated sidelines, as the server reads it. */
const london: Opening = { ...openings.get('london')!, sidelines: JSON.parse(readFileSync(path.join(ROOT, 'coaching', 'london.json'), 'utf8')).sidelines };
const opening = (id: string) => (id === 'london' ? london : (openings.get(id) ?? null));
const course = (id: string) => opening(id)!;

const BENONI = 'leaves-1-c5';
const [FIRST, SECOND] = london.lines.map((l) => l.slug);
/** The position after 1.d4 c5, White to play 2.d5: the card only the Benoni sideline teaches. */
const c5 = positionKey(sidelineOf(london, BENONI)!.line!.plies[2]);
const start = positionKey(london.lines[0].plies[0]);

const now = new Date('2026-12-28T12:00:00Z');
const at = { before: new Date('2026-12-29T00:00:00Z'), today: '2026-12-28', now, opening };
const card = (opening_id: string, position_key: string, extra: Partial<DeckCard> = {}): DeckCard => ({
  opening_id,
  position_key,
  state: 0,
  due: new Date('2026-12-27T12:00:00Z'),
  stability: 0,
  difficulty: 0,
  reps: 0,
  lapses: 0,
  last_review: null,
  last_day: null,
  ...extra,
});
const learnedOf =
  (...slugs: string[]) =>
  (id: string, slug: string) =>
    id === 'london' && slugs.includes(slug);
const pausedOf = (...slugs: string[]) => new Map([['london', new Set(slugs)]]);

test('the Benoni sideline is what the owner met: 1...c5, its own name, a card no chapter teaches', () => {
  const s = sidelineOf(london, BENONI)!;
  assert.equal(s.num, '1...c5');
  assert.equal(sidelineName(s), 'Benoni move order');
  assert.ok(lineCards(london, BENONI).includes(c5));
  assert.ok(!courseCards(london).has(c5));
});

test('a sideline goes by its own name, else by its lesson’s move and the moves before, never by the opening variation', () => {
  const unnamed = london.sidelines!.items.find((s) => s.line && !s.name)!;
  assert.equal(sidelineName(unnamed), unnamed.line!.name);
  assert.match(sidelineName(unnamed), new RegExp(`^${unnamed.num.replace(/[.+]/g, '\\$&')} after `));
  assert.equal(lessonTitle(london, BENONI), 'Sideline: Benoni move order');
  assert.equal(lessonTitle(london, FIRST), `Chapter 1: ${london.lines[0].name}`);
  assert.equal(lessonTitle(london, 'no-such-lesson'), null);
});

test('a card leaves the daily round only when every learned lesson that teaches it is out of Recall', () => {
  const isOut = lessonsOut(opening, learnedOf(FIRST, BENONI), pausedOf(BENONI));
  assert.equal(isOut('london', c5), true, 'only the Benoni teaches 1...c5');
  assert.equal(isOut('london', start), false, 'the first chapter still teaches the starting position');
  assert.equal(isOut('vienna', start), false, 'another course is not touched');

  const both = lessonsOut(opening, learnedOf(FIRST, BENONI), pausedOf(BENONI, FIRST));
  assert.equal(both('london', start), true);
  for (const key of lineCards(london, FIRST)) assert.equal(both('london', key), true);

  const notLearned = lessonsOut(opening, learnedOf(FIRST), pausedOf(BENONI));
  assert.equal(notLearned('london', c5), false, 'a switch on a lesson not learned holds nothing back');

  const second = lessonsOut(opening, learnedOf(FIRST, SECOND), pausedOf(FIRST));
  const shared = lineCards(london, FIRST).filter((k) => lineCards(london, SECOND).includes(k));
  const own = lineCards(london, FIRST).filter((k) => !lineCards(london, SECOND).includes(k));
  assert.ok(shared.length && own.length);
  assert.ok(shared.every((k) => !second('london', k)), 'moves the second chapter also teaches stay in');
  assert.ok(own.every((k) => second('london', k)), 'moves only the first chapter teaches leave');
});

test('a lesson out of Recall leaves the round and every count; its moves wait, and come back on switching it on', () => {
  const cards = [card('london', c5), card('london', start), card('carokann', lineCards(course('carokann'), course('carokann').lines[0].slug)[1])];
  const all = roundCards(cards, at);
  assert.equal(all.length, 3);
  const isLessonOut = lessonsOut(opening, learnedOf(FIRST, BENONI), pausedOf(BENONI));
  const due = roundCards(cards, { ...at, isLessonOut });
  assert.deepEqual(
    due,
    all.filter((d) => d.key !== c5),
  );
  assert.deepEqual(heldCards(cards, { ...at, isLessonOut }), [{ openingId: 'london', key: c5 }], 'it can still be recalled on purpose');
  assert.deepEqual(chapterDue(heldCards(cards, { ...at, isLessonOut }), london, BENONI), [{ openingId: 'london', key: c5 }], 'from its own row');
  assert.deepEqual(roundCards(cards, { ...at, isLessonOut: lessonsOut(opening, learnedOf(FIRST, BENONI), new Map()) }), all, 'back on, all back');

  // With its course out too, it waits once.
  const both = { ...at, isLessonOut, paused: new Set(['london']) };
  assert.deepEqual(
    heldCards(cards, both).map((d) => d.key).sort(),
    [c5, start].sort(),
  );
});

test('a position another course asks is still asked through that course when a lesson switch holds the London copy', () => {
  const cards = [card('london', start), card('vienna', start)];
  const isLessonOut = lessonsOut(opening, learnedOf(FIRST), pausedOf(FIRST));
  assert.deepEqual(roundCards(cards, { ...at, isLessonOut }), [{ openingId: 'vienna', key: start }]);
  assert.deepEqual(heldCards(cards, { ...at, isLessonOut }), [], 'asked through the Vienna, so nothing waits');
});

test('a capped round fills with what a learned chapter teaches first; sideline cards take the places left', () => {
  const chapterKeys = lineCards(london, FIRST).filter((k) => k !== start).slice(0, 4);
  // The sideline card is the most urgent, so plain due order would ask it first.
  const due: Due[] = [c5, ...chapterKeys].map((key) => ({ openingId: 'london', key }));
  const learned = learnedOf(FIRST, BENONI);
  assert.deepEqual(chaptersFirst(due, 10, course, learned), due, 'when everything fits, nothing changes');
  assert.deepEqual(chaptersFirst(due, 5, course, learned), due);
  const four = chaptersFirst(due, 4, course, learned);
  assert.deepEqual(four, due.slice(1), 'the sideline card waits for the next round');
  assert.deepEqual(chaptersFirst(due, 2, course, learned), due.slice(1, 3), 'the chapter cards in their own due order');
  // A place the chapters leave goes to the sideline card, and the round keeps due order.
  const fewChapters = [due[1], due[0], due[2]];
  assert.deepEqual(chaptersFirst([...fewChapters, due[3]], 3, course, learned), [due[1], due[2], due[3]]);
  assert.deepEqual(chaptersFirst([due[0], due[1], due[2], { openingId: 'london', key: lineCards(london, 'leaves-1-b6').find((k) => !courseCards(london).has(k))! }], 3, course, learned), [due[0], due[1], due[2]], 'two sideline cards, one place: the more urgent');

  // A chapter not learned teaches nothing yet: its card is no chapter card.
  const second = lineCards(london, SECOND).filter((k) => !lineCards(london, FIRST).includes(k))[0];
  const mixed: Due[] = [{ openingId: 'london', key: second }, due[1]];
  assert.deepEqual(chaptersFirst(mixed, 1, course, learnedOf(FIRST)), [due[1]]);
  assert.deepEqual(chaptersFirst(mixed, 1, course, learnedOf(FIRST, SECOND)), [mixed[0]]);

  // The round built from it asks every picked card and none of the rest.
  const runs = buildRuns(four, course, 4);
  assert.deepEqual(runs.flatMap((r) => r.asks.map((a) => a.key)).sort(), chapterKeys.slice().sort());
});

test('a card says which learned lesson put it in the deck, when, and links to that lesson on its course page', () => {
  const runs = buildRuns([{ openingId: 'london', key: c5 }], course, Infinity);
  const [run] = byLearned(runs, course, learnedOf(FIRST, BENONI), (_, slug) => (slug === BENONI ? '24 Nov' : null));
  const [ask] = run.asks;
  assert.equal(ask.where?.slug, BENONI);
  assert.equal(ask.where?.name, 'Benoni move order', 'the name its row shows');
  assert.equal(ask.learnedOn, '24 Nov');
  assert.equal(lessonOnPage('london', ask.where!), '/openings/london?tab=leave&line=leaves-1-c5');
  assert.equal(lessonOnPage('london', ask.where!), sidelineHref('london', BENONI));

  const [notLearned] = byLearned(runs, course, () => false, () => '24 Nov');
  assert.equal(notLearned.asks[0].learnedOn, undefined, 'no date for a lesson the learner has not learned');

  const chapterKey = lineCards(london, FIRST).filter((k) => k !== start)[2];
  const [chapterRun] = byLearned(buildRuns([{ openingId: 'london', key: chapterKey }], course, Infinity), course, learnedOf(FIRST), () => '3 Dec');
  const where = chapterRun.asks[0].where!;
  assert.equal(where.slug, FIRST);
  const href = new URL(lessonOnPage('london', where), 'https://chesslab.test');
  assert.equal(href.searchParams.get('tab'), 'map');
  assert.equal(href.searchParams.get('open'), '1');
  const opened = mapAt(href.searchParams.get('at'), mapLines(london));
  assert.equal(mapLines(london)[opened!.line].slug, FIRST, 'the Full map opens that chapter');
});

test('the migration only adds: one table, keyed per learner, course and lesson, gone with its learner', () => {
  const migration = readFileSync(path.join(import.meta.dirname, '../db/migrations/021_lesson_pauses.sql'), 'utf8');
  assert.match(migration, /create table lesson_pauses/);
  assert.match(migration, /references "user" \("id"\) on delete cascade/);
  assert.match(migration, /primary key \(user_id, opening_id, line_slug\)/);
  assert.doesNotMatch(migration, /\b(drop|alter|update)\b|delete from/i, 'additive only');
});
