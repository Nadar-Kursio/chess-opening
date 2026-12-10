import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { chapters, courseProgress, type LineProgress } from '../src/lib/course.ts';
import { checkpointHref, coursePath, walkPath, type LessonDays } from '../src/lib/units.ts';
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
const days: LessonDays = { today: '2026-12-10', dayOf: (at) => new Date(at).toISOString().slice(0, 10) };

const row = (slug: string, steps: Partial<Record<'learned_at' | 'drilled_at' | 'recalled_at' | 'quizzed_at', string>>): LineProgress => ({
  line_slug: slug,
  learned_at: null,
  drilled_at: null,
  recalled_at: null,
  quizzed_at: null,
  quiz_best: null,
  clean_runs: 0,
  runs: 0,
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
      else {
        const unit = pathOf(op).units.find((u) => checkpointHref(op.id, u) === next.href)!;
        for (const ch of unit.chapters) byLine.set(ch.slug, all(ch.slug));
      }
    }
    const p = courseProgress(op, byLine, days);
    assert.equal(p.next, null, op.id);
    assert.equal(p.chaptersDone, op.lines.length, op.id);
  }
});
