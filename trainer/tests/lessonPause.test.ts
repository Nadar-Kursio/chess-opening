import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { lessonTitle, positionKey, sidelineHref, sidelineName, sidelineOf } from '../src/lib/course.ts';
import { lessonOnPage, mapAt, mapLines } from '../src/lib/courseMap.ts';
import { buildRuns, byLearned, chapterDue, courseCards, lineCards, pathsFor, teachersOf, type Due } from '../src/lib/recall.ts';
import { chaptersFirst, heldCards, lessonHold, roundCards, type DeckCard } from '../src/lib/round.ts';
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
  assert.equal(sidelineName(london, s), 'Benoni move order');
  assert.ok(lineCards(london, BENONI).includes(c5));
  assert.ok(!courseCards(london).has(c5));
});

test('a sideline goes by its own name, else by its lesson’s move and the moves before, never by the opening variation', () => {
  const unnamed = london.sidelines!.items.find((s) => s.line && !s.name)!;
  assert.equal(sidelineName(london, unnamed), unnamed.line!.name);
  assert.match(sidelineName(london, unnamed), new RegExp(`^${unnamed.num.replace(/[.+]/g, '\\$&')} after `));
  assert.equal(lessonTitle(london, BENONI), 'Sideline: Benoni move order');
  assert.equal(lessonTitle(london, FIRST), `Chapter 1: ${london.lines[0].name}`);
  assert.equal(lessonTitle(london, 'no-such-lesson'), null);
});

test('a card leaves the daily round only when every learned lesson that teaches it is out of Recall', () => {
  const isOut = lessonHold(opening, learnedOf(FIRST, BENONI), pausedOf(BENONI));
  assert.equal(isOut('london', c5), true, 'only the Benoni teaches 1...c5');
  assert.equal(isOut('london', start), false, 'the first chapter still teaches the starting position');
  assert.equal(isOut('vienna', start), false, 'another course is not touched');

  const both = lessonHold(opening, learnedOf(FIRST, BENONI), pausedOf(BENONI, FIRST));
  assert.equal(both('london', start), true);
  for (const key of lineCards(london, FIRST)) assert.equal(both('london', key), true);

  const notLearned = lessonHold(opening, learnedOf(FIRST), pausedOf(BENONI));
  assert.equal(notLearned('london', c5), false, 'a switch on a lesson not learned holds nothing back');

  const second = lessonHold(opening, learnedOf(FIRST, SECOND), pausedOf(FIRST));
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
  const isLessonOut = lessonHold(opening, learnedOf(FIRST, BENONI), pausedOf(BENONI));
  const due = roundCards(cards, { ...at, isLessonOut });
  assert.deepEqual(
    due,
    all.filter((d) => d.key !== c5),
  );
  assert.deepEqual(heldCards(cards, { ...at, isLessonOut }), [{ openingId: 'london', key: c5 }], 'it can still be recalled on purpose');
  assert.deepEqual(chapterDue(heldCards(cards, { ...at, isLessonOut }), london, BENONI, (slug) => learnedOf(FIRST, BENONI)('london', slug)), [{ openingId: 'london', key: c5 }], 'from its own row');
  assert.deepEqual(roundCards(cards, { ...at, isLessonOut: lessonHold(opening, learnedOf(FIRST, BENONI), new Map()) }), all, 'back on, all back');

  // With its course out too, it waits once.
  const both = { ...at, isLessonOut, paused: new Set(['london']) };
  assert.deepEqual(
    heldCards(cards, both).map((d) => d.key).sort(),
    [c5, start].sort(),
  );
});

test('a position another course asks is still asked through that course when a lesson switch holds the London copy', () => {
  const cards = [card('london', start), card('vienna', start)];
  const isLessonOut = lessonHold(opening, learnedOf(FIRST), pausedOf(FIRST));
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
  const [run] = byLearned(runs, course, learnedOf(FIRST, BENONI), (_, slugs) => (slugs.includes(BENONI) ? '24 Nov' : null));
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

/** A London position Recall asks that no lesson's Learn teaches, an opponent's deviation the first chapter meets and names. */
function deviation() {
  const key = [...pathsFor(london, 'white').where].find(
    ([k, lessons]) => lessons[0]?.slug === FIRST && !london.lines.some((l) => lineCards(london, l.slug).includes(k)) && !london.sidelines!.items.some((s) => s.line && lineCards(london, s.slug).includes(k)),
  )?.[0];
  assert.ok(key, 'the first chapter names a deviation no Learn teaches');
  return key;
}

test('a deviation card is taught by the chapter Recall names it by: that chapter’s switch holds it, and its round asks it', () => {
  const key = deviation();
  assert.deepEqual(teachersOf(london, key, (slug) => slug === FIRST), [FIRST]);
  assert.deepEqual(teachersOf(london, key, () => false), [], 'no learned lesson, no teacher');
  assert.equal(lessonHold(opening, learnedOf(FIRST), pausedOf(FIRST))('london', key), true);
  assert.equal(lessonHold(opening, learnedOf(FIRST), pausedOf(BENONI))('london', key), false);
  const [run] = byLearned(buildRuns([{ openingId: 'london', key }], course, Infinity), course, learnedOf(FIRST));
  assert.equal(run.asks[0].where?.slug, FIRST, 'the header names the chapter whose switch holds it');
  const due = [{ openingId: 'london', key }];
  assert.deepEqual(chapterDue(due, london, FIRST, (slug) => slug === FIRST), due, 'its own round and due count take it');
  assert.deepEqual(chapterDue(due, london, FIRST, () => false), [], 'with the chapter not learned, only what its Learn puts in the deck');
  // A sideline position the first chapter also names as a deviation is the sideline's: its Learn taught it.
  assert.deepEqual(teachersOf(london, c5, learnedOf(FIRST, BENONI).bind(null, 'london')), [BENONI]);
});

/** Every course with its generated sidelines, as the server reads them. */
const withCoaching = [...openings.values()].map((op) => {
  const file = path.join(ROOT, 'coaching', `${op.id}.json`);
  const sidelines = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).sidelines : undefined;
  return sidelines ? ({ ...op, sidelines } as Opening) : op;
});

/**
 * A daily run over a card only a sideline's Learn teaches and a deeper deviation card on its path, which
 * a chapter names: the run replays the chapter, so the sideline card meets the chapter's name too.
 */
function sidelineUnderDeviation() {
  for (const op of withCoaching) {
    for (const side of ['white', 'black'] as const) {
      const { where, parent } = pathsFor(op, side);
      for (const [deep, lessons] of where) {
        if (lessons[0]?.chapter === null || teachersOf(op, deep, () => true).some((slug) => lessons[0].slug !== slug)) continue;
        for (let k = parent.get(deep)?.from; k; k = parent.get(k)?.from) {
          const taught = teachersOf(op, k, () => true);
          if (taught.length !== 1 || op.lines.some((l) => l.slug === taught[0]) || !where.get(k)?.some((w) => w.slug === lessons[0].slug)) continue;
          const runs = buildRuns([{ openingId: op.id, key: k }, { openingId: op.id, key: deep }], () => op, Infinity);
          if (runs.length === 1 && runs[0].asks.find((a) => a.key === k)?.where?.slug === lessons[0].slug) return { op, sideline: taught[0], card: k, runs };
        }
      }
    }
  }
  return null;
}

test('a card replayed in a chapter’s run is still named by the learned lesson that teaches it', () => {
  const found = sidelineUnderDeviation();
  assert.ok(found, 'some course has a sideline card on the way to a chapter’s deviation');
  const { op, sideline, card, runs } = found;
  const learned = (_: string, slug: string) => slug === sideline || op.lines.some((l) => l.slug === slug);
  let dated: string[] = [];
  const [run] = byLearned(runs, () => op, learned, (_, slugs) => ((dated = [...dated, ...slugs]), 'x'));
  const ask = run.asks.find((a) => a.key === card)!;
  assert.equal(ask.where?.slug, sideline, `${op.id}: named by the sideline, whose switch holds it`);
  assert.ok(dated.includes(sideline));
});

test('every card in every course is named by a lesson that teaches it, with every lesson learned', () => {
  for (const op of withCoaching) {
    const isLearned = () => true;
    for (const side of ['white', 'black'] as const) {
      const keys = [...pathsFor(op, side).where.keys()];
      if (!keys.length) continue;
      const runs = byLearned(buildRuns(keys.map((key) => ({ openingId: op.id, key })), () => op, Infinity), () => op, isLearned);
      for (const a of runs.flatMap((r) => r.asks)) {
        const teachers = teachersOf(op, a.key, isLearned);
        if (teachers.length) assert.ok(teachers.includes(a.where!.slug), `${op.id}: ${a.key} named by ${a.where?.slug}, taught by ${teachers}`);
      }
    }
  }
});

test('a card is dated by the first learned lesson that teaches it, whichever names it', () => {
  const shared = lineCards(london, FIRST).find((k) => k !== start && lineCards(london, SECOND).includes(k))!;
  let asked: string[] = [];
  byLearned(buildRuns([{ openingId: 'london', key: shared }], course, Infinity), course, learnedOf(FIRST, SECOND), (_, slugs) => ((asked = slugs), 'x'));
  assert.deepEqual(asked.slice().sort(), [FIRST, SECOND].sort());
});

test('an own name two sidelines share gets their lessons’ move order, so every sideline’s name is its own', () => {
  const raids = london.sidelines!.items.filter((s) => s.name === '...Qb6, the b2 raid');
  assert.equal(raids.length, 2);
  const names = raids.map((s) => sidelineName(london, s));
  assert.notEqual(names[0], names[1]);
  for (const [i, s] of raids.entries()) assert.equal(names[i], `...Qb6, the b2 raid (${s.line!.name})`);
  for (const id of ['london', 'sicilian', 'carokann', 'kid', 'scandinavian', 'slav', 'vienna']) {
    const op = { ...openings.get(id)!, sidelines: JSON.parse(readFileSync(path.join(ROOT, 'coaching', `${id}.json`), 'utf8')).sidelines } as Opening;
    const all = op.sidelines!.items.map((s) => sidelineName(op, s));
    assert.equal(new Set(all).size, all.length, `${id}: every sideline has a name of its own`);
  }
});

test('the migration only adds: one table, keyed per learner, course and lesson, gone with its learner', () => {
  const migration = readFileSync(path.join(import.meta.dirname, '../db/migrations/021_lesson_pauses.sql'), 'utf8');
  assert.match(migration, /create table lesson_pauses/);
  assert.match(migration, /references "user" \("id"\) on delete cascade/);
  assert.match(migration, /primary key \(user_id, opening_id, line_slug\)/);
  assert.doesNotMatch(migration, /\b(drop|alter|update)\b|delete from/i, 'additive only');
});
