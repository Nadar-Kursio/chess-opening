import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { chapters, courseProgress, type Chapter, type LineProgress } from '../src/lib/course.ts';
import {
  assumeSaved,
  chapterHref,
  chapterLabel,
  checkpointAsks,
  checkpointFrom,
  checkpointHref,
  checkpointName,
  checkpointParts,
  coursePath,
  finishedToday,
  forToday,
  isInParts,
  itemKey,
  lessonDays,
  nextAfter,
  nextPartWords,
  noProgress,
  partAction,
  partByKey,
  partChapters,
  partKey,
  partLabel,
  partPhrase,
  partStatus,
  partToOpen,
  pathItem,
  pathNext,
  taskCountWords,
  unitCheckpointName,
  unitCheckpointStatus,
  unitName,
  walkPath,
  type CheckpointPart,
  type LessonDays,
  type PartProgress,
  type Unit,
} from '../src/lib/units.ts';
import type { Opening, Stage } from '../src/lib/types.ts';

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
  assert.equal(p1.next?.href, '/openings/vienna/checkpoint/foundation/1');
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
  assert.equal(left.next?.href, '/openings/vienna/checkpoint/foundation/1');
});

test('a checkpoint partly passed asks for the rest, and the course is complete only when every step is', () => {
  const op = opening('legalsmate');
  const chs = chapters(op);
  const part = new Map(chs.map((ch, i) => [ch.slug, i === 0 ? all(ch.slug) : lesson(ch.slug)]));
  const p = courseProgress(op, part, days);
  assert.equal(p.next?.kind, 'checkpoint');
  assert.equal(p.next?.slug, chs[1].slug);
  assert.equal(p.next?.kind === 'checkpoint' && p.next.label, `Finish ${partLabel(p.next.part)!.toLowerCase()}`);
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
      else for (const ch of next.part.chapters) byLine.set(ch.slug, all(ch.slug));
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

test('today’s one lesson is a chapter’s lesson or a whole checkpoint part, nothing smaller', () => {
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
  assert.ok(done(chs.map((ch, i) => [ch.slug, i < 2 ? all(ch.slug, TODAY) : lesson(ch.slug)])), 'its first part passed today');
  assert.ok(!done(chs.map((ch, i) => [ch.slug, i < 2 ? all(ch.slug) : lesson(ch.slug)])), 'its first part passed yesterday');
  assert.ok(!done([['some-sideline', lesson('some-sideline', TODAY)]]), 'a sideline’s Drill');
  assert.deepEqual(
    finishedToday(path, new Map(chs.map((ch) => [ch.slug, all(ch.slug, TODAY)])), days).map((f) => [f.kind, f.name]),
    path.units[0].parts.map((p, i, parts) => ['checkpoint', i === parts.length - 1 ? `${unitName(path.units[0])} checkpoint` : checkpointName(p)]),
    'each part, the last named for the whole checkpoint, and no lessons from its test-out',
  );
  assert.deepEqual(finishedToday(path, new Map([[chs[0].slug, lesson(chs[0].slug, TODAY)]]), days).map((f) => f.kind === 'lesson' && [f.chapter, f.name]), [[chs[0].number, chs[0].name]]);
});

/* ---------- checkpoint parts ---------- */

const unitOf = (op: Opening, key = 'foundation') => pathOf(op).units.find((u) => u.key === key)!;
const walkUnit = (op: Opening, byLine: Map<string, LineProgress>, calendar?: LessonDays) =>
  walkPath(op.id, pathOf(op), byLine, calendar).units.find((u) => u.unit.key === 'foundation')!;
const states = (op: Opening, byLine: Map<string, LineProgress>) => walkUnit(op, byLine, days).parts.map((p) => p.state);
/** UI text keeps "part 2 of 3" and "about 4 min" on one line: compare it as words. */
const plain = (s: string | null | undefined) => s?.replace(/ /g, ' ');
const fake = (n: number) => ({ key: 'foundation', number: 1, stage: {} as Stage, chapters: chapters(opening('vienna')).slice(0, n), parts: [] }) as Unit;
const sizes = (n: number) => checkpointParts(fake(n)).map((p) => p.chapters.length);
/** The Caro-Kann's Foundation: the unit in parts these tests walk. */
const caroKann = opening('carokann');
const lessonsOf = (unit: Unit, at = YESTERDAY) => new Map(unit.chapters.map((ch) => [ch.slug, lesson(ch.slug, at)]));
const passing = (byLine: Map<string, LineProgress>, part: CheckpointPart, at = YESTERDAY) =>
  new Map([...byLine, ...part.chapters.map((ch) => [ch.slug, all(ch.slug, at)] as const)]);

test('a checkpoint comes in parts of two chapters, the last taking three when the count is odd', () => {
  assert.deepEqual([2, 3, 4, 5, 6, 7, 8].map(sizes), [[2], [3], [2, 2], [2, 3], [2, 2, 2], [2, 2, 3], [2, 2, 2, 2]]);
  assert.deepEqual(sizes(1), [1], 'a unit of one chapter is one part');
  for (const op of openings) {
    for (const u of pathOf(op).units) {
      assert.deepEqual(u.parts.map((p) => p.chapters.length), sizes(u.chapters.length), `${op.id}/${u.key}`);
      // Parts follow the path and cover every chapter once.
      assert.deepEqual(u.parts.flatMap((p) => p.chapters), u.chapters, op.id);
      assert.deepEqual(u.parts.map((p) => p.number), u.parts.map((_, i) => i + 1), op.id);
      assert.ok(u.parts.every((p) => p.unit === u && p.of === u.parts.length), op.id);
    }
  }
  assert.ok(unitOf(caroKann).parts.length >= 3, 'these tests need the Caro-Kann Foundation in three parts or more');
});

test('a part is addressed, keyed and named by its number only when its unit is in parts', () => {
  const caro = unitOf(caroKann);
  assert.ok(isInParts(caro));
  assert.deepEqual(caro.parts.map((p) => p.key), caro.parts.map((p) => partKey('foundation', p.number)));
  assert.equal(partKey('foundation', 2), 'foundation/2');
  assert.equal(checkpointHref('carokann', caro.parts[1]), '/openings/carokann/checkpoint/foundation/2');
  assert.equal(checkpointHref('carokann', caro), '/openings/carokann/checkpoint/foundation');
  assert.equal(plain(checkpointName(caro.parts[1])), `Foundation checkpoint · part 2 of ${caro.parts.length}`);
  assert.equal(plain(partLabel(caro.parts[1])), `Part 2 of ${caro.parts.length}`);
  assert.equal(plain(partPhrase(caro.parts[1])), 'part 2 of the Foundation checkpoint');
  assert.equal(unitCheckpointName(caro), 'Foundation checkpoint');
  assert.equal(partChapters(caro.parts[1]), `Chapters ${caro.parts[1].chapters.map((ch) => ch.number).join(' and ')}`);
  const numbered = (...n: number[]) => ({ chapters: n.map((number) => ({ number }) as Chapter) });
  assert.equal(partChapters(numbered(5, 6, 7)), 'Chapters 5, 6 and 7');
  assert.equal(partChapters(numbered(4)), 'Chapter 4');
  // A checkpoint in one sitting: no part wording, the unit's own key and address.
  const single = pathOf(caroKann).units.find((u) => !isInParts(u)) ?? pathOf(opening('jobava')).units[0];
  const [only] = single.parts;
  assert.ok(!isInParts(single));
  assert.equal(only.key, single.key);
  assert.equal(partLabel(only), null);
  assert.equal(checkpointName(only), unitCheckpointName(single));
  assert.equal(partPhrase(only), `the ${unitCheckpointName(single)}`);
  const path = pathOf(caroKann);
  assert.equal(partByKey(path, 'foundation/2'), path.units[0].parts[1]);
  assert.equal(partByKey(path, 'foundation'), null, 'a unit in parts has no part by its own key');
  assert.equal(partByKey(path, partKey('foundation', 99)), null);
  assert.equal(partByKey(path, partKey('foundation', '02')), null);
});

test('parts open one after another once the unit’s lessons are done', () => {
  const unit = unitOf(caroKann);
  const [p1, p2] = unit.parts;
  const rest = (from: number) => unit.parts.slice(from).map(() => 'after');
  const lessons = lessonsOf(unit);
  assert.ok(states(caroKann, new Map()).every((s) => s === 'waiting'));
  assert.deepEqual(states(caroKann, lessons), ['open', ...rest(1)]);
  assert.deepEqual(states(caroKann, passing(lessons, p1)), ['passed', 'open', ...rest(2)]);
  // Part 2 is passed but part 1 isn't: part 1 is still the one to take.
  assert.deepEqual(states(caroKann, passing(lessons, p2)), ['open', 'passed', ...rest(2)]);
  const walked = walkUnit(caroKann, lessons, days);
  assert.equal(walked.checkpoint, 'open');
  assert.equal(walked.current?.part, walked.unit.parts[0]);
  const done = new Map(unit.chapters.map((ch) => [ch.slug, all(ch.slug)]));
  assert.ok(states(caroKann, done).every((s) => s === 'passed'));
  assert.equal(walkUnit(caroKann, done, days).checkpoint, 'passed');
  assert.equal(walkUnit(caroKann, done, days).current, null);
});

test('a part waits a night after the unit’s last lesson, and after any earlier part passed today', () => {
  const [foundation, structure] = pathOf(caroKann).units;
  const [p1, p2, p3] = foundation.parts;
  const lessonsToday = new Map(foundation.chapters.map((ch, i) => [ch.slug, lesson(ch.slug, i === foundation.chapters.length - 1 ? TODAY : YESTERDAY)]));
  assert.equal(states(caroKann, lessonsToday)[0], 'tomorrow');
  const lessons = lessonsOf(foundation);
  const firstToday = passing(lessons, p1, TODAY);
  assert.deepEqual(states(caroKann, firstToday).slice(0, 2), ['passed', 'tomorrow']);
  assert.equal(walkUnit(caroKann, firstToday).parts[1].state, 'open', 'without the learner’s calendar nothing waits');
  // Part 1 passed today, part 2 the day before: part 3 still waits, one part a day.
  const twoDays = passing(passing(lessons, p2, YESTERDAY), p1, TODAY);
  assert.deepEqual(states(caroKann, twoDays).slice(0, 3), ['passed', 'passed', 'tomorrow']);
  assert.equal(walkUnit(caroKann, passing(passing(lessons, p1), p2), days).parts[2].state, 'open', 'both on earlier days');
  // While part 2 waits, the path goes on to the next unit's first lesson, and tomorrow comes back to part 2.
  const walked = walkPath(caroKann.id, pathOf(caroKann), firstToday, days);
  assert.equal(walked.units[0].checkpoint, 'tomorrow');
  assert.equal(walked.next?.kind, 'lesson');
  assert.equal(walked.next?.slug, structure.chapters[0].slug);
  assert.ok(walked.tomorrow?.kind === 'checkpoint' && walked.tomorrow.isTomorrow && walked.tomorrow.part.key === p2.key);
  assert.equal(walkPath(caroKann.id, pathOf(caroKann), lessons, days).tomorrow?.href, walkPath(caroKann.id, pathOf(caroKann), lessons, days).next?.href, 'nothing waiting: tomorrow is the next thing');
  // Once nothing else is left, the waiting part is the path's next thing, for tomorrow.
  const others = new Map([...firstToday, ...caroKann.lines.filter((l) => !foundation.chapters.some((ch) => ch.slug === l.slug)).map((l) => [l.slug, all(l.slug)] as const)]);
  const left = walkPath(caroKann.id, pathOf(caroKann), others, days).next;
  assert.ok(left?.kind === 'checkpoint' && left.isTomorrow && left.part.key === p2.key);
  assert.equal(forToday(left), null);
  assert.ok(p3);
});

test('after a part passes, the next part is the path’s next thing, by its own address and name', () => {
  const unit = unitOf(caroKann);
  const [p1, p2] = unit.parts;
  const lessons = lessonsOf(unit);
  const first = walkPath(caroKann.id, pathOf(caroKann), lessons, days).next;
  assert.ok(first?.kind === 'checkpoint' && first.part.key === p1.key);
  assert.equal(first.href, checkpointHref('carokann', p1));
  assert.equal(plain(first.label), `Take part 1 of ${unit.parts.length}`);
  assert.equal(first.slug, p1.chapters[0].slug);
  const next = walkPath(caroKann.id, pathOf(caroKann), passing(lessons, p1), days).next;
  assert.ok(next?.kind === 'checkpoint' && next.part.key === p2.key);
  assert.equal(next.href, '/openings/carokann/checkpoint/foundation/2');
  assert.equal(next.name, checkpointName(p2));
  // Half of part 2 passed: it is finished, from the chapter still to pass.
  const half = passing(lessons, p1).set(p2.chapters[0].slug, all(p2.chapters[0].slug));
  const finish = walkPath(caroKann.id, pathOf(caroKann), half, days).next;
  assert.equal(plain(finish?.label), `Finish part 2 of ${unit.parts.length}`);
  assert.equal(finish?.slug, p2.chapters[1].slug);
  // An end screen as part 1 will be once saved today: part 2 waits for tomorrow, the path goes on.
  const savedToday = assumeSaved(lessons, p1.chapters.map((ch) => ch.slug), ['recall', 'quiz'], TODAY);
  assert.equal(pathNext(caroKann, chapters(caroKann), savedToday, days)?.href, `/openings/carokann/${pathOf(caroKann).units[1].chapters[0].slug}/learn`);
  // A checkpoint in one sitting reads as it always has.
  const jobava = opening('jobava');
  const one = walkPath(jobava.id, pathOf(jobava), lessonsOf(unitOf(jobava)), days).next;
  assert.ok(!isInParts(unitOf(jobava)), 'needs the Jobava Foundation in one sitting');
  assert.equal(one?.name, 'Foundation checkpoint');
  assert.equal(one?.href, '/openings/jobava/checkpoint/foundation');
  assert.equal(one?.label, 'Take the checkpoint');
});

test('the path says where each part stands, and offers one button for it', () => {
  const unit = unitOf(caroKann);
  const [p1, p2, p3] = unit.parts;
  const view = (byLine: Map<string, LineProgress>) => {
    const walked = walkPath(caroKann.id, pathOf(caroKann), byLine, days);
    const w = walked.units[0];
    return {
      unit: plain(unitCheckpointStatus(w).status),
      parts: w.parts.map((s) => [partStatus(s, walked.next?.kind === 'checkpoint' && walked.next.part === s.part), plain(partAction(w, s, walked.next))]),
    };
  };
  const lessons = lessonsOf(unit);
  const of = unit.parts.length;
  const fresh = view(lessons);
  assert.equal(fresh.unit, `${of} parts`, 'no part taken yet');
  assert.deepEqual(fresh.parts[0], ['Up next', `Take part 1 of ${of}`]);
  assert.deepEqual(fresh.parts[1], ['After part 1', undefined]);
  // Part 1 passed today: part 2 waits, with a way to take it now anyway.
  const waiting = view(passing(lessons, p1, TODAY));
  assert.equal(waiting.unit, `${p1.chapters.length * 2} of ${unit.chapters.length * 2} passed`, 'once anything passed, the heading counts tasks');
  assert.deepEqual(waiting.parts.slice(0, 3), [['Passed', undefined], ['Best tomorrow', 'Take it now anyway'], ['After part 2', undefined]]);
  // A started part that waits says it can be finished; still "now anyway" when it is all the path has left.
  const started = passing(lessons, p1, TODAY).set(p2.chapters[0].slug, all(p2.chapters[0].slug, TODAY));
  assert.deepEqual(view(started).parts[1], ['Best tomorrow', 'Finish it now anyway'], 'a started part still says when it can be taken');
  const everythingElse = new Map([...passing(lessons, p1, TODAY), ...caroKann.lines.filter((l) => !unit.chapters.some((ch) => ch.slug === l.slug)).map((l) => [l.slug, all(l.slug)] as const)]);
  assert.deepEqual(view(everythingElse).parts[1], ['Best tomorrow', 'Take it now anyway']);
  const onlyLeft = walkPath(caroKann.id, pathOf(caroKann), everythingElse, days).next;
  assert.equal(onlyLeft?.label, 'Take it now anyway', 'the path’s next thing, best tomorrow, says so too');
  // One task of a part passed: the part still says where it stands, and counts its tasks as the end screen does.
  const oneItem = passing(lessons, p1).set(p2.chapters[0].slug, row(p2.chapters[0].slug, { learned_at: YESTERDAY, drilled_at: YESTERDAY, recalled_at: YESTERDAY }));
  const finishing = view(oneItem).parts[1];
  assert.deepEqual(finishing, ['Up next', `Finish part 2 of ${of}`]);
  assert.equal(plain(taskCountWords(walkUnit(caroKann, oneItem, days).parts[1].count)), `1 of ${p2.chapters.length * 2} passed`);
  // Lessons still to take: the test-out goes on the first part that has some.
  const someLearned = new Map(unit.chapters.slice(0, 4).map((ch) => [ch.slug, lesson(ch.slug)]));
  const testOut = view(someLearned);
  assert.equal(testOut.unit, `After chapter ${unit.chapters.at(-1)!.number}`);
  // Half of a part-1 test-out passed: the part and the unit heading each count their own tasks.
  const half = new Map([[p1.chapters[0].slug, all(p1.chapters[0].slug, TODAY)]]);
  assert.equal(view(half).unit, `2 of ${unit.chapters.length * 2} passed`);
  assert.equal(view(half).parts[0][0], `After chapter ${unit.chapters.at(-1)!.number}`);
  assert.deepEqual(testOut.parts.map(([, action]) => action), unit.parts.map((p) => (p === p3 ? 'Already know these? Test out' : undefined)));
  assert.equal(view(new Map()).parts[0][1], 'Already know these? Test out', 'nothing learned: part 1');
  // Half a test-out: the button finishes it.
  assert.equal(view(new Map([[p1.chapters[0].slug, all(p1.chapters[0].slug, TODAY)]])).parts[0][1], 'Finish the test-out');
  // A checkpoint in one sitting: the words it always had, and no part's button while it is up next.
  const jobava = opening('jobava');
  const jw = walkPath(jobava.id, pathOf(jobava), lessonsOf(unitOf(jobava)), days);
  assert.deepEqual(unitCheckpointStatus(jw.units[0]), { status: 'Ready', when: null });
  assert.equal(partAction(jw.units[0], jw.units[0].parts[0], jw.next), null);
  assert.equal(unitCheckpointStatus(walkPath(jobava.id, pathOf(jobava), new Map(), days).units[0]).status, `After chapter ${unitOf(jobava).chapters.at(-1)!.number}`);
});

test('a part’s end screen says when the next part is, as the path will have it', () => {
  const unit = unitOf(caroKann);
  const [p1, p2] = unit.parts;
  const after = (byLine: Map<string, LineProgress>) => nextPartWords(walkUnit(caroKann, byLine, days).current);
  const lessons = lessonsOf(unit);
  assert.deepEqual(after(passing(lessons, p1, TODAY)), { note: 'Part 2 is on tomorrow’s plan.', label: 'Continue to part 2 now' });
  assert.deepEqual(after(passing(lessons, p1)), { note: 'Part 2 is next.', label: 'Continue to part 2 now' });
  // A test-out of part 1 with later lessons still to take: part 2 waits for them.
  const testedOut = passing(new Map(), p1, TODAY);
  assert.deepEqual(after(testedOut), { note: `Part 2 opens after chapter ${unit.chapters.at(-1)!.number}.`, label: 'Test out part 2 now' });
  // Part 2's own lessons done, a later one not: nothing in part 2 to test out of.
  const laterLeft = passing(new Map(unit.chapters.slice(0, -1).map((ch) => [ch.slug, lesson(ch.slug)])), p1, TODAY);
  assert.deepEqual(after(laterLeft), { note: `Part 2 opens after chapter ${unit.chapters.at(-1)!.number}.`, label: null });
  assert.equal(after(new Map(unit.chapters.map((ch) => [ch.slug, all(ch.slug)]))), null, 'every part passed');
  assert.ok(p2);
});

test('a unit’s own address opens its first part not yet passed, or its first when all are', () => {
  const unit = unitOf(caroKann);
  const lessons = lessonsOf(unit);
  assert.equal(partToOpen(unit, new Map()), unit.parts[0]);
  assert.equal(partToOpen(unit, lessons), unit.parts[0]);
  assert.equal(partToOpen(unit, passing(passing(lessons, unit.parts[0]), unit.parts[1])), unit.parts[2]);
  assert.equal(partToOpen(unit, new Map(unit.chapters.map((ch) => [ch.slug, all(ch.slug)]))), unit.parts[0]);
  // A step page sent from a part goes back to it; a link from before parts goes back to the unit.
  const path = pathOf(caroKann);
  const [own] = path.units;
  assert.equal(chapterHref('carokann', unit.chapters[2].slug, 'drill', unit.parts[1]), `/openings/carokann/${unit.chapters[2].slug}/drill?checkpoint=foundation/2`);
  assert.equal(checkpointFrom(path, 'foundation/2'), own.parts[1]);
  assert.equal(checkpointFrom(path, 'foundation'), own);
});

test('the day’s recorded checkpoint: a part by its key, and a unit’s key from before parts as the part it stands for', () => {
  const path = pathOf(caroKann);
  const [unit] = path.units;
  const lessons = lessonsOf(unit);
  const legacy = { kind: 'checkpoint' as const, key: 'foundation' };
  const item = (byLine: Map<string, LineProgress>, it = legacy) => pathItem(caroKann.id, path, byLine, it, days);

  const fresh = item(lessons)!;
  assert.ok('next' in fresh && fresh.next.kind === 'checkpoint' && fresh.next.part === unit.parts[0]);
  assert.equal(itemKey(fresh), 'foundation/1');
  // Part 1 passed today: the unit's record ticks, as that part.
  const ticked = item(passing(lessons, unit.parts[0], TODAY))!;
  assert.ok('finish' in ticked);
  assert.deepEqual(ticked.finish, { kind: 'checkpoint', key: 'foundation/1', name: checkpointName(unit.parts[0]), at: new Date(TODAY) });
  // Part 1 passed on an earlier day: the record stands for part 2.
  assert.equal(itemKey(item(passing(lessons, unit.parts[0]))!), 'foundation/2');
  // A part's own key.
  const second = item(passing(lessons, unit.parts[0], TODAY), { kind: 'checkpoint', key: 'foundation/2' })!;
  assert.ok('next' in second && second.next.href === '/openings/carokann/checkpoint/foundation/2');
  assert.equal(item(lessons, { kind: 'checkpoint', key: partKey('foundation', 99) }), null);
  assert.equal(item(lessons, { kind: 'checkpoint', key: 'nowhere' }), null);
  // A unit of one part goes by its own key, as it always has.
  const jobava = opening('jobava');
  const jl = new Map(unitOf(jobava).chapters.map((ch) => [ch.slug, all(ch.slug, TODAY)]));
  const one = pathItem(jobava.id, pathOf(jobava), jl, legacy, days)!;
  assert.ok('finish' in one && one.finish.key === 'foundation' && one.finish.name === 'Foundation checkpoint');
});

test('the part that passes the whole checkpoint is named for the checkpoint', () => {
  const path = pathOf(caroKann);
  const [unit] = path.units;
  const allButLast = unit.parts.slice(0, -1).reduce((m, p) => passing(m, p, TODAY), lessonsOf(unit));
  const named = (byLine: Map<string, LineProgress>) => finishedToday(path, byLine, days).filter((f) => f.kind === 'checkpoint').map((f) => f.name);
  assert.deepEqual(named(allButLast), unit.parts.slice(0, -1).map(checkpointName));
  const whole = passing(allButLast, unit.parts.at(-1)!, '2026-12-10T11:00:00Z');
  assert.deepEqual(named(whole), [...unit.parts.slice(0, -1).map(checkpointName), 'Foundation checkpoint']);
});

test('a part asks only what it still has to: its own chapters’ lines and quizzes', () => {
  const unit = unitOf(caroKann);
  const [a, b] = unit.parts[1].chapters;
  const asks = checkpointAsks(unit.parts[1], new Map([[a.slug, all(a.slug)], [b.slug, row(b.slug, { recalled_at: YESTERDAY })]]));
  assert.deepEqual(asks.lines, []);
  assert.deepEqual(asks.quizzes, [b]);
});

test('each part shows its chapters’ two tasks, and the heading counts every task passed', () => {
  const unit = unitOf(caroKann);
  const [p1, p2] = unit.parts;
  const [c1, c2] = p1.chapters;
  const [c3] = p2.chapters;
  // The learner's own day: chapter 1's line and quiz passed, chapter 2's line, chapter 3's line.
  const byLine = new Map([
    ...lessonsOf(unit),
    [c1.slug, all(c1.slug)],
    [c2.slug, row(c2.slug, { learned_at: YESTERDAY, drilled_at: YESTERDAY, recalled_at: YESTERDAY })],
    [c3.slug, row(c3.slug, { learned_at: YESTERDAY, drilled_at: YESTERDAY, recalled_at: YESTERDAY })],
  ]);
  const w = walkUnit(caroKann, byLine, days);
  const marks = (s: PartProgress) => s.tasks.map((t) => [t.chapter.number, t.isTestPassed, t.isQuizPassed]);
  assert.deepEqual(marks(w.parts[0]), [[c1.number, true, true], [c2.number, true, false]]);
  assert.deepEqual(marks(w.parts[1]), [[c3.number, true, false], [p2.chapters[1].number, false, false]]);
  assert.deepEqual(w.parts.map((s) => s.count), [{ passed: 3, total: 4 }, { passed: 1, total: 4 }, ...unit.parts.slice(2).map((p) => ({ passed: 0, total: p.chapters.length * 2 }))]);
  assert.deepEqual(w.count, { passed: 4, total: unit.chapters.length * 2 });
  assert.equal(plain(unitCheckpointStatus(w).status), `4 of ${unit.chapters.length * 2} passed`);
  // Beside each part, where it stands; its count goes with its chapters.
  assert.deepEqual(w.parts.slice(0, 2).map((s) => [partStatus(s, w.current === s), plain(taskCountWords(s.count))]), [
    ['Up next', '3 of 4 passed'],
    ['After part 1', '1 of 4 passed'],
  ]);
  assert.ok(w.parts[1].isPartlyPassed && w.parts[1].state === 'after', 'started, and waiting for part 1');
  // Nothing passed: no count, the plain words.
  const fresh = walkUnit(caroKann, lessonsOf(unit), days);
  assert.deepEqual(fresh.count, { passed: 0, total: unit.chapters.length * 2 });
  assert.deepEqual(unitCheckpointStatus(fresh), { status: `${unit.parts.length} parts`, when: null });
  // In one sitting: the same count, with no part wording.
  const jobava = opening('jobava');
  const [only] = unitOf(jobava).chapters;
  const jw = walkUnit(jobava, new Map([...lessonsOf(unitOf(jobava)), [only.slug, all(only.slug)]]), days);
  assert.equal(plain(unitCheckpointStatus(jw).status), `2 of ${unitOf(jobava).chapters.length * 2} passed`);
  assert.deepEqual(unitCheckpointStatus(walkUnit(jobava, lessonsOf(unitOf(jobava)), days)), { status: 'Ready', when: null });
  // A started sitting whose count took the heading still says when it can be taken; open today, nothing to add.
  assert.equal(unitCheckpointStatus(jw).when, null, 'open');
  const lessonToday = new Map([...lessonsOf(unitOf(jobava)), [unitOf(jobava).chapters[1].slug, lesson(unitOf(jobava).chapters[1].slug, TODAY)], [only.slug, all(only.slug)]]);
  assert.deepEqual(unitCheckpointStatus(walkUnit(jobava, lessonToday, days)), { status: `2\u00a0of\u00a0${unitOf(jobava).chapters.length * 2} passed`, when: 'Best tomorrow' });
  const unlearned = new Map([[only.slug, all(only.slug)]]);
  assert.deepEqual(unitCheckpointStatus(walkUnit(jobava, unlearned, days)), {
    status: `2\u00a0of\u00a0${unitOf(jobava).chapters.length * 2} passed`,
    when: `After chapter ${unitOf(jobava).chapters.at(-1)!.number}`,
  });
  // A unit in parts says when on each part, never on its heading.
  assert.equal(unitCheckpointStatus(w).when, null);
});
