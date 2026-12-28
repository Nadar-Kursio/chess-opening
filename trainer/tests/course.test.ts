import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import {
  buildTree,
  chapters,
  courseProgress,
  courseStart,
  lineSide,
  otherChapterMoves,
  positionKey,
  punishQuestions,
  quizFor,
  sidesTaught,
  stepPassed,
  theCourse,
  toMove,
  turnOf,
  type LineProgress,
} from '../src/lib/course.ts';
import { Save } from '../src/lib/saves.ts';
import { checkpointHref, checkpointName, coursePath, partKey, partLabel } from '../src/lib/units.ts';
import type { Opening, Ply } from '../src/lib/types.ts';

// Runs against the real compiled course: CONTENT_DIR, else trainer/content (npm run content).
const ROOT = process.env.CONTENT_DIR ?? path.join(import.meta.dirname, '..', 'content');
const openings: Opening[] = readdirSync(path.join(ROOT, 'openings')).map(
  (f) => JSON.parse(readFileSync(path.join(ROOT, 'openings', f), 'utf8')) as Opening,
);

const isLegal = (p: Ply, from: string, to: string) => {
  const i = p.legal?.indexOf(from + to) ?? -1;
  return i >= 0 && i % 4 === 0;
};

test('every chapter has a slug and something for the learner to play', () => {
  for (const op of openings) {
    for (const ch of chapters(op)) {
      assert.match(ch.slug, /^[a-z0-9-]+$/, `${op.id}: ${ch.name}`);
      assert.ok(ch.yourMoves > 0, `${op.id}/${ch.slug} asks nothing`);
    }
  }
});

test('every quiz answer is a legal move by the learner in the position shown', () => {
  for (const op of openings) {
    for (const line of op.lines) {
      const you = turnOf(lineSide(op, line));
      const qs = quizFor(op, line);
      assert.ok(qs.length > 0, `${op.id}/${line.slug} has no quiz`);
      for (const q of qs) {
        const where = `${op.id}/${line.slug} ${q.id}`;
        assert.equal(toMove(q.position), you, where);
        assert.equal(q.answer.turn, you, where);
        assert.ok(isLegal(q.position, q.answer.from!, q.answer.to!), `${where}: answer not legal`);
      }
      assert.equal(new Set(qs.map((q) => q.id)).size, qs.length, `${op.id}/${line.slug} repeats`);
    }
  }
});

test('the free-practice tree is connected, and every edge is legal where it starts', () => {
  for (const op of openings) {
    for (const side of sidesTaught(op)) {
      const tree = buildTree(op, side);
      assert.ok(tree.nodes[tree.root], `${op.id} ${side}: no root`);
      const seen = new Set([tree.root]);
      const queue = [tree.root];
      while (queue.length) {
        const key = queue.shift()!;
        const n = tree.nodes[key];
        for (const e of n.moves) {
          assert.ok(tree.nodes[e.next], `${op.id}: dangling edge ${e.num}`);
          if (n.legal) assert.ok(n.legal.includes(e.from + e.to), `${op.id}: ${e.num} illegal`);
          if (!seen.has(e.next)) {
            seen.add(e.next);
            queue.push(e.next);
          }
        }
      }
      assert.equal(seen.size, Object.keys(tree.nodes).length, `${op.id} ${side}: unreachable nodes`);
    }
  }
});

test('punish questions are only opponent blunders', () => {
  for (const op of openings) {
    for (const q of punishQuestions(op, op.orientation)) {
      assert.equal(q.sev, 'blunder');
      assert.notEqual(toMove(q.before!), turnOf(op.orientation));
    }
  }
});

test('course progress counts four steps a chapter and points at the next lesson', () => {
  const op = openings.find((o) => o.id === 'london')!;
  const chs = chapters(op);
  const foundation = coursePath(op.progression.stages, chs).units[0].chapters;
  const lesson = (slug: string): LineProgress => ({
    line_slug: slug,
    learned_at: '2026-10-01',
    drilled_at: '2026-10-01',
    recalled_at: null,
    quizzed_at: null,
    quiz_best: null,
    clean_runs: 0,
    runs: 1,
  });
  const p = courseProgress(op, new Map([[foundation[0].slug, lesson(foundation[0].slug)]]));
  assert.equal(p.total, chs.length * 4);
  assert.equal(p.done, 2);
  assert.equal(p.learned, 1);
  assert.equal(p.next?.kind, 'lesson');
  assert.equal(p.next?.slug, foundation[1].slug);
  // Every lesson of the Foundation unit done: the first part of its checkpoint comes next.
  const unitDone = courseProgress(op, new Map(foundation.map((ch) => [ch.slug, lesson(ch.slug)])));
  assert.equal(unitDone.next?.kind, 'checkpoint');
  const { part, ...next } = unitDone.next as Extract<typeof unitDone.next, { kind: 'checkpoint' }>;
  assert.equal(part.key, partKey('foundation', 1));
  assert.deepEqual(next, {
    kind: 'checkpoint',
    isTomorrow: false,
    slug: foundation[0].slug,
    step: 'recall',
    name: checkpointName(part),
    href: checkpointHref('london', part),
    label: `Take ${partLabel(part)!.toLowerCase()}`,
  });
});

test('position keys separate the side to move', () => {
  const start = openings[0].lines[0].plies[0];
  assert.equal(positionKey(start).at(-1), 'w');
});

test('a Drill opened partway saves as practice but leaves the step to a whole run', () => {
  const drill = { mode: 'drill', correct: 4, wrong: 0, hints: 0, score: null };
  assert.equal(stepPassed(drill), true);
  assert.equal(stepPassed({ ...drill, partial: true }), false);
  assert.equal(stepPassed({ mode: 'quiz', wrong: 0, hints: 0, score: 100, partial: true }), false);

  const session = { openingId: 'london', lineSlug: 'ne5-attack', ...drill, positions: [] };
  const save = (s: object) => Save.safeParse({ id: crypto.randomUUID(), at: Date.now(), kind: 'session', session: s });
  assert.ok(save(session).success, 'a save without the flag, as older clients send it');
  const parsed = save({ ...session, partial: true });
  assert.ok(parsed.success && parsed.data.kind === 'session' && parsed.data.session.partial === true);
});

test('a move another chapter plays from the same position is named with its chapter, and is never the line\'s own', () => {
  for (const op of openings) {
    for (const line of op.lines) {
      const you = turnOf(lineSide(op, line));
      line.plies.forEach((p, i) => {
        if (toMove(p) !== you) return;
        for (const m of otherChapterMoves(op, line, i)) {
          const where = `${op.id}/${line.slug} ${m.num}`;
          assert.ok(isLegal(p, m.from, m.to), `${where}: not legal here`);
          assert.notEqual(m.from + m.to, line.plies[i + 1]?.from! + line.plies[i + 1]?.to!, `${where}: the line's own move`);
          const chapter = op.lines[chapters(op).find((ch) => ch.number === m.chapter)!.index];
          assert.ok(chapter && chapter !== line && chapter.name === m.name, `${where}: names the wrong chapter`);
          assert.ok(chapter.plies.some((q, j) => positionKey(q) === positionKey(p) && chapter.plies[j + 1]?.from === m.from && chapter.plies[j + 1]?.to === m.to), `${where}: that chapter doesn't play it`);
        }
      });
    }
  }
});

test('the Caro-Kann chapters against the Advance name each other\'s third move, in Drill and in the quiz', () => {
  const op = openings.find((o) => o.id === 'carokann')!;
  const bySlug = (slug: string) => op.lines.find((l) => l.slug === slug)!;
  const bf5 = bySlug('advance-quiet');
  const c5 = bySlug('botvinnik-carls-c3');
  assert.deepEqual(otherChapterMoves(op, bf5, 5).map((m) => m.num), ['3...c5']);
  assert.deepEqual(otherChapterMoves(op, c5, 5).map((m) => [m.num, m.chapter]), [['3...Bf5', 1]]);
  const key = positionKey(bf5.plies[5]);
  for (const line of [bf5, c5]) {
    const q = quizFor(op, line, 100).find((x) => x.kind === 'recall' && positionKey(x.position) === key);
    if (q) assert.ok(q.also?.length, `${line.slug}: the quiz would mark the other third move wrong`);
  }
});

test('a course starts from the position every chapter shares, before any chapter’s own move', () => {
  for (const op of openings) {
    const start = courseStart(op);
    const k = op.lines[0].plies.indexOf(start);
    assert.ok(k >= 0, op.id);
    // Every line passes through it, and they part on the very next move (or one of them ends there).
    for (const line of op.lines) assert.equal(line.plies[k]?.fen, start.fen, `${op.id}/${line.slug}`);
    const nexts = new Set<string | undefined>(op.lines.map((l) => l.plies[k + 1]?.san));
    assert.ok(nexts.size > 1 || op.lines.length === 1 || nexts.has(undefined), op.id);
  }
});

test('a course named in a sentence takes "the", except a possessive name', () => {
  assert.equal(theCourse('London System'), 'the London System');
  assert.equal(theCourse('The Elephant Trap'), 'the Elephant Trap');
  assert.equal(theCourse("Legal's Mate"), "Legal's Mate");
  assert.equal(theCourse('Scholar’s Mate'), 'Scholar’s Mate');
  assert.equal(theCourse("King's Indian Defence"), "the King's Indian Defence");
  assert.equal(theCourse("Queen's Gambit"), "the Queen's Gambit");
  assert.equal(theCourse("Noah's Ark Trap"), "the Noah's Ark Trap");
  for (const op of openings) assert.ok(!/the the /i.test(theCourse(op.name)), op.name);
});
