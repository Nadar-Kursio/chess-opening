import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { chapters, courseProgress, type LineProgress } from '../src/lib/course.ts';
import {
  assumeSaved,
  chapterHref,
  chapterLabel,
  checkpointAsks,
  checkpointFrom,
  coursePath,
  finishedToday,
  forToday,
  lessonDays,
  nextAfter,
  noProgress,
  pathNext,
  unitName,
  walkPath,
  type LessonDays,
} from '../src/lib/units.ts';
import type { Opening } from '../src/lib/types.ts';

// Runs against the real compiled course: CONTENT_DIR, else trainer/content (npm run content).
const ROOT = process.env.CONTENT_DIR ?? path.join(import.meta.dirname, '..', 'content');
const openings: Opening[] = readdirSync(path.join(ROOT, 'openings')).map(
  (f) => JSON.parse(readFileSync(path.join(ROOT, 'openings', f), 'utf8')) as Opening,
);
const opening = (id: string) => openings.find((o) => o.id === id)!;
const pathOf = (op: Opening) => coursePath(op.progression.stages, chapters(op));

const YESTERDAY = '2026-12-09T10:00:00Z';
const TODAY = '2026-12-10T10:00:00Z';
const days: LessonDays = lessonDays('UTC', new Date(TODAY));

const row = (slug: string, steps: Partial<Record<'learned_at' | 'drilled_at' | 'recalled_at' | 'quizzed_at', string>>): LineProgress => ({
  ...noProgress(slug),
  ...steps,
});
const lesson = (slug: string, at = YESTERDAY) => row(slug, { learned_at: at, drilled_at: at });
const all = (slug: string, at = YESTERDAY) => row(slug, { learned_at: at, drilled_at: at, recalled_at: at, quizzed_at: at });

test('every chapter of every shipped course is in exactly one unit, and every unit has a stage', () => {
  for (const op of openings) {
    const { units, after } = pathOf(op);
    assert.ok(units.length > 0, op.id);
    const placed = units.flatMap((u) => u.chapters.map((ch) => ch.index));
    assert.deepEqual([...placed].sort((a, b) => a - b), op.lines.map((_, i) => i), op.id);
    assert.equal(units.length + after.length, op.progression.stages.length, op.id);
    assert.deepEqual(units.map((u) => u.number), units.map((_, i) => i + 1), op.id);
    assert.equal(new Set(units.map((u) => u.key)).size, units.length, op.id);
    for (const u of units) {
      assert.match(u.key, /^[a-z]+$/, op.id);
      // Inside a unit the chapters keep the order they were written in.
      assert.deepEqual(u.chapters.map((ch) => ch.index), [...u.chapters.map((ch) => ch.index)].sort((a, b) => a - b), op.id);
    }
  }
});

test('a chapter joins the stage of its tier, or the nearest earlier one', () => {
  const tiers = ['Foundation', 'Structure', 'Plans', 'Mastery'];
  for (const op of openings) {
    for (const u of pathOf(op).units) {
      for (const ch of u.chapters) {
        const own = op.progression.stages.some((s) => s.tier === ch.tier);
        if (own) assert.equal(u.stage.tier, ch.tier, `${op.id}/${ch.slug}`);
        else assert.ok(tiers.indexOf(u.stage.tier) < tiers.indexOf(ch.tier!), `${op.id}/${ch.slug}`);
      }
    }
  }
});

test('a trap course with one stage is one unit', () => {
  const { units, after } = pathOf(opening('legalsmate'));
  assert.equal(units.length, 1);
  assert.equal(units[0].chapters.length, opening('legalsmate').lines.length);
  assert.deepEqual(after, []);
});

test('the Vienna starts with Black’s five main replies', () => {
  const { units, after } = pathOf(opening('vienna'));
  assert.deepEqual(units.map((u) => u.key), ['foundation', 'structure', 'plans']);
  for (const slug of ['gambit-bg4', 'exf4', 'nc6', 'bc4-f4', 'd6-bc4', 'bc5']) {
    assert.ok(units[0].chapters.some((ch) => ch.slug === slug), slug);
  }
  assert.deepEqual(after.map((s) => s.tier), ['Mastery']);
});

test('the path goes breadth first: a unit’s lessons, then its checkpoint, then the next unit', () => {
  const op = opening('vienna');
  const { units } = pathOf(op);
  const [first, second] = units;
  const p0 = courseProgress(op, new Map(), days);
  assert.equal(p0.next?.kind, 'lesson');
  assert.equal(p0.next?.slug, first.chapters[0].slug);
  assert.equal(p0.next?.href, `/openings/vienna/${first.chapters[0].slug}/learn`);
  assert.equal(p0.next?.label, 'Start the lesson');

  const learnOnly = new Map([[first.chapters[0].slug, row(first.chapters[0].slug, { learned_at: YESTERDAY })]]);
  assert.equal(courseProgress(op, learnOnly, days).next?.href, `/openings/vienna/${first.chapters[0].slug}/drill`);
  assert.equal(courseProgress(op, learnOnly, days).next?.label, 'Continue the lesson');

  const unitLearned = new Map(first.chapters.map((ch) => [ch.slug, lesson(ch.slug)]));
  const p1 = courseProgress(op, unitLearned, days);
  assert.equal(p1.next?.kind, 'checkpoint');
  assert.equal(p1.next?.href, '/openings/vienna/checkpoint/foundation');
  assert.equal(p1.next?.step, 'recall');
  assert.equal(p1.learned, first.chapters.length);
  assert.deepEqual(p1.checkpoints, { passed: 0, total: units.length });

  const unitPassed = new Map(first.chapters.map((ch) => [ch.slug, all(ch.slug)]));
  const p2 = courseProgress(op, unitPassed, days);
  assert.equal(p2.next?.slug, second.chapters[0].slug);
  assert.equal(p2.next?.step, 'learn');
  assert.equal(p2.checkpoints.passed, 1);
});

test('a checkpoint whose last lesson was today waits for tomorrow, and the path goes on', () => {
  const op = opening('vienna');
  const [first, second] = pathOf(op).units;
  const today = new Map(first.chapters.map((ch, i) => [ch.slug, lesson(ch.slug, i === 0 ? TODAY : YESTERDAY)]));
  const walked = walkPath(op.id, pathOf(op), today, days);
  assert.equal(walked.units[0].checkpoint, 'tomorrow');
  assert.equal(walked.next?.slug, second.chapters[0].slug);
  // Without the learner's calendar nothing waits.
  assert.equal(walkPath(op.id, pathOf(op), today).next?.kind, 'checkpoint');
  // With every lesson done, the waiting checkpoint is what is left.
  const everything = new Map(op.lines.map((l) => [l.slug, lesson(l.slug, TODAY)]));
  const left = walkPath(op.id, pathOf(op), everything, days);
  assert.equal(left.next?.kind, 'checkpoint');
  assert.equal(left.next?.href, '/openings/vienna/checkpoint/foundation');
});

test('a checkpoint partly passed asks for the rest, and the course is complete only when every step is', () => {
  const op = opening('legalsmate');
  const chs = chapters(op);
  const part = new Map(chs.map((ch, i) => [ch.slug, i === 0 ? all(ch.slug) : lesson(ch.slug)]));
  const p = courseProgress(op, part, days);
  assert.equal(p.next?.kind, 'checkpoint');
  assert.equal(p.next?.slug, chs[1].slug);
  assert.equal(p.next?.label, 'Finish the checkpoint');
  const done = courseProgress(op, new Map(chs.map((ch) => [ch.slug, all(ch.slug)])), days);
  assert.equal(done.next, null);
  assert.equal(done.chaptersDone, chs.length);
  assert.deepEqual(done.checkpoints, { passed: 1, total: 1 });
});

test('every shipped course walks from nothing to complete along its path', () => {
  for (const op of openings) {
    const byLine = new Map<string, LineProgress>();
    const seen = new Set<string>();
    for (let guard = 0; guard < op.lines.length * 4 + 4; guard++) {
      const { next } = courseProgress(op, byLine, days);
      if (!next) break;
      const key = `${next.kind}:${next.slug}:${next.step}`;
      assert.ok(!seen.has(key), `${op.id} loops at ${key}`);
      seen.add(key);
      const r = byLine.get(next.slug) ?? row(next.slug, {});
      if (next.kind === 'lesson') byLine.set(next.slug, { ...r, [next.step === 'learn' ? 'learned_at' : 'drilled_at']: YESTERDAY });
      else for (const ch of next.unit.chapters) byLine.set(ch.slug, all(ch.slug));
    }
    const p = courseProgress(op, byLine, days);
    assert.equal(p.next, null, op.id);
    assert.equal(p.chaptersDone, op.lines.length, op.id);
  }
});

test('chapters are numbered in path order, so the numbers never jump', () => {
  for (const op of openings) {
    const order = pathOf(op).units.flatMap((u) => u.chapters);
    assert.deepEqual(order.map((ch) => ch.number), order.map((_, i) => i + 1), op.id);
  }
  // The Sicilian's first chapter as written is a Plans chapter: on the path it comes late.
  const sicilian = chapters(opening('sicilian'));
  assert.ok(sicilian[0].number > 1);
  assert.equal(sicilian.find((ch) => ch.number === 1)!.tier, 'Foundation');
});

test('a checkpoint best left for tomorrow is the next thing only when nothing else is, and never today’s', () => {
  const op = opening('london');
  const chs = chapters(op);
  const everything = new Map(chs.map((ch) => [ch.slug, lesson(ch.slug, TODAY)]));
  const { next } = walkPath(op.id, pathOf(op), everything, days);
  assert.equal(next?.kind, 'checkpoint');
  assert.ok(next?.kind === 'checkpoint' && next.isTomorrow);
  assert.equal(forToday(next), null);
  assert.equal(pathNext(op, chs, everything, days), null, 'an end screen has nothing more on this course today');
  const yesterday = new Map(chs.map((ch) => [ch.slug, lesson(ch.slug)]));
  assert.ok(forToday(walkPath(op.id, pathOf(op), yesterday, days).next));
});

test('a checkpoint passed by testing out is not a lesson taken today, so it does not wait for tomorrow', () => {
  const op = opening('legalsmate');
  const chs = chapters(op);
  // Every line passed from memory today (test-out stamps Learn and Drill with the Test's time); one quiz missed.
  const testedOut = new Map(chs.map((ch, i) => [ch.slug, row(ch.slug, { learned_at: TODAY, drilled_at: TODAY, recalled_at: TODAY, ...(i ? { quizzed_at: TODAY } : {}) })]));
  const walked = walkPath(op.id, pathOf(op), testedOut, days);
  assert.equal(walked.units[0].checkpoint, 'open');
  // A lesson really taken today, before its Test, still makes the checkpoint wait.
  const learnedToday = new Map(testedOut).set(chs[0].slug, row(chs[0].slug, { learned_at: TODAY, drilled_at: TODAY }));
  assert.equal(walkPath(op.id, pathOf(op), learnedToday, days).units[0].checkpoint, 'tomorrow');
});

test('a checkpoint asks each chapter’s line and quiz until each has passed', () => {
  const op = opening('legalsmate');
  const [unit] = pathOf(op).units;
  const [a, b] = unit.chapters;
  const asks = checkpointAsks(unit, new Map([[a.slug, all(a.slug)], [b.slug, row(b.slug, { recalled_at: YESTERDAY })]]));
  assert.deepEqual(asks.lines.map((ch) => ch.slug), unit.chapters.slice(2).map((ch) => ch.slug));
  assert.deepEqual(asks.quizzes.map((ch) => ch.slug), unit.chapters.slice(1).map((ch) => ch.slug));
});

test('a step page sent from a checkpoint knows it, by the one parameter chapterHref writes', () => {
  const op = opening('vienna');
  const path = pathOf(op);
  const href = chapterHref('vienna', 'exf4', 'drill', path.units[0]);
  assert.equal(href, '/openings/vienna/exf4/drill?checkpoint=foundation');
  assert.equal(checkpointFrom(path, new URL(href, 'http://x').searchParams.get('checkpoint')), path.units[0]);
  assert.equal(checkpointFrom(path, 'nowhere'), null);
  assert.equal(checkpointFrom(path, undefined), null);
  assert.equal(chapterHref('vienna', 'exf4', 'learn'), '/openings/vienna/exf4/learn');
});

test('progress as it will be once saved fills only what is missing', () => {
  const saved = assumeSaved(new Map([['a', row('a', { learned_at: YESTERDAY })]]), ['a', 'b'], ['learn', 'drill'], TODAY);
  assert.equal(saved.get('a')!.learned_at, YESTERDAY);
  assert.equal(saved.get('a')!.drilled_at, TODAY);
  assert.equal(saved.get('b')!.learned_at, TODAY);
  assert.equal(saved.get('b')!.recalled_at, null);
});

test('after a step: Learn hands to Drill, a Test to its Quiz, a Drill to the path as it will be once saved', () => {
  const op = opening('vienna');
  const chs = chapters(op);
  const [first, second] = pathOf(op).units[0].chapters;
  assert.deepEqual(nextAfter(op, chs, first.slug, 'learn', new Map(), days), { href: `/openings/vienna/${first.slug}/drill`, label: 'Play it back from memory' });
  assert.deepEqual(nextAfter(op, chs, first.slug, 'recall', new Map(), days), { href: `/openings/vienna/${first.slug}/quiz`, label: 'Next: Quiz' });
  // The Drill just played counts as saved, Learn included: the path goes on to the next chapter, by number and name.
  assert.deepEqual(nextAfter(op, chs, first.slug, 'drill', new Map(), days, new Date(TODAY)), { href: `/openings/vienna/${second.slug}/learn`, label: chapterLabel(second) });
  assert.equal(chapterLabel(second), `Next: chapter 2, ${second.name}`);
  assert.equal(chapterLabel({ number: 7, name: 'A chapter name long enough that the number would make the label too long' }), 'Next: A chapter name long enough that the number would make the label too long');
  // A unit's last lesson today: its checkpoint waits for tomorrow and the path goes on to the next unit.
  const london = opening('london');
  const lch = chapters(london);
  const foundation = pathOf(london).units[0].chapters;
  const unitLast = foundation.at(-1)!;
  const earlier = new Map(foundation.filter((ch) => ch !== unitLast).map((ch) => [ch.slug, lesson(ch.slug, TODAY)]));
  const next = nextAfter(london, lch, unitLast.slug, 'drill', earlier, days, new Date(TODAY));
  const structure = pathOf(london).units[1].chapters[0];
  assert.equal(next?.href, `/openings/london/${structure.slug}/learn`);
  // The course's last lesson today, with every other checkpoint passed: nothing more on it today.
  const lastUnit = pathOf(london).units.at(-1)!;
  const last = lastUnit.chapters.at(-1)!;
  const before = new Map(lch.map((ch) => [ch.slug, lastUnit.chapters.includes(ch) ? (ch === last ? row(ch.slug, { learned_at: TODAY }) : lesson(ch.slug, TODAY)) : all(ch.slug)]));
  assert.equal(nextAfter(london, lch, last.slug, 'drill', before, days, new Date(TODAY)), null);
  // A sideline's Drill goes back to the sidelines.
  const sideline = london.sidelines?.items.find((s) => s.line);
  if (sideline) assert.deepEqual(nextAfter(london, lch, sideline.slug, 'drill', new Map(), days), { href: '/openings/london#sidelines', label: 'Back to sidelines' });
});

test('today’s one lesson is a chapter’s lesson or a whole checkpoint, nothing smaller', () => {
  const op = opening('legalsmate');
  const path = pathOf(op);
  const chs = path.units[0].chapters;
  const done = (rows: [string, LineProgress][]) => finishedToday(path, new Map(rows), days).length > 0;
  assert.ok(done([[chs[0].slug, lesson(chs[0].slug, TODAY)]]), 'a Drill passed today');
  assert.ok(!done([[chs[0].slug, lesson(chs[0].slug, YESTERDAY)]]), 'yesterday’s');
  assert.ok(!done([[chs[0].slug, row(chs[0].slug, { learned_at: TODAY })]]), 'Learn alone');
  assert.ok(!done([[chs[0].slug, row(chs[0].slug, { learned_at: YESTERDAY, drilled_at: YESTERDAY, quizzed_at: TODAY })]]), 'a lone quiz');
  // One checkpoint item tested out today: its lesson stamps are the Test's, not a lesson.
  assert.ok(!done([[chs[0].slug, row(chs[0].slug, { learned_at: TODAY, drilled_at: TODAY, recalled_at: TODAY })]]), 'one checkpoint item');
  assert.ok(done(chs.map((ch) => [ch.slug, all(ch.slug, TODAY)])), 'the whole checkpoint passed today');
  assert.ok(!done([['some-sideline', lesson('some-sideline', TODAY)]]), 'a sideline’s Drill');
  assert.deepEqual(
    finishedToday(path, new Map(chs.map((ch) => [ch.slug, all(ch.slug, TODAY)])), days).map((f) => [f.kind, f.name]),
    [['checkpoint', `${unitName(path.units[0])} checkpoint`]],
    'the checkpoint, named, and no lessons from its test-out',
  );
  assert.deepEqual(finishedToday(path, new Map([[chs[0].slug, lesson(chs[0].slug, TODAY)]]), days).map((f) => f.kind === 'lesson' && [f.chapter, f.name]), [[chs[0].number, chs[0].name]]);
});
