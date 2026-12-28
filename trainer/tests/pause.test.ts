import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { courseDoors, questsAfter, questsFor, type DayShape, type QuestCourse } from '../src/lib/quests.ts';
import { courseCards, lineCards } from '../src/lib/recall.ts';
import { dueByCourse, heldCards, roundCards, type DeckCard } from '../src/lib/round.ts';
import { dayLesson, headline, isDayBegun, isDayRecord, pathDone, planDay, replanDay, replanForPause, todayRound, type DayRecord, type NextStep } from '../src/lib/today.ts';
import type { Opening } from '../src/lib/types.ts';

const ROOT = process.env.CONTENT_DIR ?? path.join(import.meta.dirname, '..', 'content');
const openings = new Map<string, Opening>(
  readdirSync(path.join(ROOT, 'openings')).map((f) => {
    const op = JSON.parse(readFileSync(path.join(ROOT, 'openings', f), 'utf8')) as Opening;
    return [op.id, op];
  }),
);
const opening = (id: string) => openings.get(id) ?? null;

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
const THREE = ['carokann', 'vienna', 'london'];
/** The first `n` positions of a course's first chapter that the other two of THREE don't ask. */
const ownCards = (id: string, n = 2) => {
  const others = THREE.filter((o) => o !== id).map((o) => courseCards(opening(o)!));
  return lineCards(opening(id)!, opening(id)!.lines[0].slug)
    .filter((k) => !others.some((c) => c.has(k)))
    .slice(0, n);
};

/** A position the London and the Vienna both ask: the starting position, where both play White's first move. */
function sharedPosition() {
  const vienna = courseCards(opening('vienna')!);
  const key = [...courseCards(opening('london')!)].find((k) => vienna.has(k));
  assert.ok(key, 'the London and the Vienna share a position');
  return { a: 'london', b: 'vienna', key };
}

test('a paused course leaves the daily round and every count of it; the others stay as they were', () => {
  const cards = THREE.flatMap((id) => ownCards(id).map((k) => card(id, k)));
  const all = roundCards(cards, at);
  assert.deepEqual([...dueByCourse(all)], [['carokann', 2], ['vienna', 2], ['london', 2]]);

  const paused = new Set(['london']);
  const due = roundCards(cards, { ...at, paused });
  assert.deepEqual([...dueByCourse(due)], [['carokann', 2], ['vienna', 2]], 'the London is out of the round');
  assert.deepEqual(
    due,
    all.filter((d) => d.openingId !== 'london'),
    'the rest keep their order',
  );
  assert.deepEqual(heldCards(cards, { ...at, paused }), all.filter((d) => d.openingId === 'london'), 'the London has its two waiting');
  assert.deepEqual(heldCards(cards, at), [], 'nothing paused, nothing held');

  const resumed = roundCards(cards, { ...at, paused: new Set() });
  assert.deepEqual(resumed, all, 'resuming puts everything back');
});

test('resumed, a backlog still comes most-forgotten first and the round size caps it', () => {
  const reviewed = (days: number) => ({ reps: 2, state: 2, stability: days, difficulty: 5, last_review: new Date('2026-12-20T12:00:00Z'), last_day: '2026-12-20' });
  const london = lineCards(opening('london')!, opening('london')!.lines[0].slug);
  const cards = london.map((k, i) => card('london', k, reviewed(1 + i)));
  const due = roundCards(cards, { ...at, paused: new Set() });
  assert.equal(due.length, london.length);
  assert.deepEqual(
    due.map((d) => d.key),
    london,
    'the shortest memory is the likeliest forgotten, so it comes first',
  );
  const round = todayRound({ rounds: planDay({ morning: due.map((d) => d.key), size: 10, next: null, finished: null }).rounds, loadLeft: due.length, clearedAt: null, due: due.length, answeredAt: [], size: 10 });
  assert.equal(round.left, Math.min(10, due.length), 'today’s round is the learner’s size at most');
});

test('a position two courses share is asked through the one not paused, and waits only when both are', () => {
  const { a, b, key } = sharedPosition();
  const cards = [card(a, key), card(b, key)];
  assert.deepEqual(roundCards(cards, { ...at, paused: new Set([a]) }), [{ openingId: b, key }]);
  assert.deepEqual(roundCards(cards, { ...at, paused: new Set([b]) }), [{ openingId: a, key }]);
  assert.deepEqual(heldCards(cards, { ...at, paused: new Set([a]) }), [], 'asked through the other course, so nothing waits');
  assert.deepEqual(roundCards(cards, { ...at, paused: new Set([a, b]) }), []);
  assert.equal(heldCards(cards, { ...at, paused: new Set([a, b]) }).length, 1, 'both paused: it waits, once');
  // Only the paused course's copy is due: it waits, and the other course doesn't ask it early.
  const onlyPaused = [card(a, key), card(b, key, { due: new Date('2027-01-05T12:00:00Z') })];
  assert.deepEqual(roundCards(onlyPaused, { ...at, paused: new Set([a]) }), []);
  assert.deepEqual(heldCards(onlyPaused, { ...at, paused: new Set([a]) }), [{ openingId: a, key }]);
  // Answered today through the paused course (on purpose), it is answered for both.
  const answered = [card(a, key, { last_day: at.today }), card(b, key)];
  assert.deepEqual(roundCards(answered, { ...at, paused: new Set([a]) }), []);
});

const next = (courseId: string, key: string): NextStep => ({
  courseId,
  key,
  slug: key,
  courseName: courseId,
  kind: 'lesson',
  chapter: 2,
  chapterName: key,
  step: 'learn',
  isLearnedToday: false,
  href: `/openings/${courseId}/${key}/learn`,
  label: 'Start the lesson',
  minutes: 3,
});
const positions = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
const USER = 'learner-1';
const DAY = '2026-12-28';
const picked = (shape: DayShape) => questsFor(USER, DAY, shape).map((q) => q.id);
const record: DayRecord = {
  morning: ['p0', 'p1'],
  rounds: [2],
  lesson: { courseId: 'london', kind: 'lesson', key: 'jobava' },
  isHeldBack: false,
  quests: picked({ hasRound: true, hasLesson: true }),
};
/** The day recorded again from scratch, as daily.ts's recordDay would, with its quests picked for its shape. */
const recorded = (morning: string[], next: NextStep | null): DayRecord => {
  const plan = planDay({ morning, size: 20, next, finished: null });
  return { ...plan, quests: picked({ hasRound: plan.rounds.length > 0, hasLesson: !!plan.lesson }) };
};

/** A day toggled the way daily.ts does it: a begun day keeps its record, one not begun is recorded again as `fresh`. */
const toggle = (
  day: DayRecord,
  paused: string[],
  { next, fresh = null, done = [], cleared = [], reset = null }: { next: NextStep | null; fresh?: DayRecord | null; done?: string[]; cleared?: string[]; reset?: string | null },
) =>
  replanForPause(day, {
    fresh,
    next,
    reset,
    isPaused: (id) => paused.includes(id),
    isDone: (l) => done.includes(`${l.courseId}/${l.key}`),
    quests: (shape) => questsAfter(USER, DAY, shape, day.quests, new Set(cleared)),
  });
/** Whether the day's quests can all be cleared: a round quest needs a round, a lesson quest a lesson, unless already cleared. */
const isClearable = (day: DayRecord, cleared: string[] = []) =>
  day.quests.every((q) => cleared.includes(q) || (q === 'recall' ? day.rounds.length > 0 : q === 'lesson' ? !!day.lesson : true));

test('a begun day: pausing the lesson’s course lends the slot to a course still in daily practice, and resuming gives it back', () => {
  const paused = toggle(record, ['london'], { next: next('vienna', 'nc6') });
  assert.deepEqual(paused, { ...record, lesson: { courseId: 'vienna', kind: 'lesson', key: 'nc6' }, pausedLesson: record.lesson });
  assert.ok(isDayRecord(paused), 'still a record the day reads');
  assert.deepEqual(toggle(paused, [], { next: next('london', 'jobava') }), record, 'resumed: lesson and quests as they were');
  // The stand-in already done, it stays the day's lesson, ticked; the London lesson is an extra.
  assert.equal(toggle(paused, [], { next: next('london', 'jobava'), done: ['vienna/nc6'] }), paused);
  assert.equal(toggle(record, ['london'], { next: next('vienna', 'nc6'), done: ['london/jobava'] }), record, 'done today, it stays the day’s, ticked');
  assert.equal(toggle(record, ['carokann'], { next: next('vienna', 'nc6') }), record, 'another course paused: nothing changes');
  // Paused again before its first resume, the London lesson is still the one kept aside.
  const twice = toggle(paused, ['london', 'vienna'], { next: next('carokann', 'exchange-nc3') });
  assert.deepEqual(twice.pausedLesson, record.lesson);
  assert.deepEqual(toggle(twice, ['vienna'], { next: next('carokann', 'exchange-nc3') }).lesson, record.lesson);
});

test('a begun day with no stand-in keeps its lesson for the resume, and Home counts the first lesson finished as the day’s meanwhile', () => {
  const paused = toggle(record, ['london'], { next: null });
  assert.equal(paused, record, 'the record keeps its London lesson and its quests');
  assert.equal(toggle(paused, [], { next: next('london', 'jobava') }), record, 'so resuming finds it there');
  const viennaFinish = { courseId: 'vienna', kind: 'lesson' as const, key: 'nc6' };
  assert.deepEqual(dayLesson(record.lesson, { isHidden: true, firstFinish: viennaFinish }), viennaFinish, 'hidden: the first lesson finished ticks as the day’s');
  assert.equal(dayLesson(record.lesson, { isHidden: true, firstFinish: null }), null);
  assert.deepEqual(dayLesson(record.lesson, { isHidden: false, firstFinish: viennaFinish }), record.lesson);
  const tick = pathDone('vienna', 'Vienna Game', { kind: 'lesson', key: 'nc6', name: '2...Nc6', chapter: 2, at: new Date('2026-12-28T15:00:00Z') }, dayLesson(record.lesson, { isHidden: true, firstFinish: viennaFinish }));
  assert.equal(tick.isExtra, false, 'so "Finish today’s lesson" can be cleared');
});

test('a begun backlog day: a new lesson can’t stand in for the paused one, as planDay would hold it back', () => {
  const backlog: DayRecord = { ...record, rounds: [20, 20], lesson: { courseId: 'london', kind: 'checkpoint', key: 'foundation' } };
  assert.equal(toggle(backlog, ['london'], { next: next('vienna', 'nc6') }), backlog, 'a Learn is held back, so the record stays');
  assert.equal(planDay({ morning: positions(80), size: 20, next: next('vienna', 'nc6'), finished: null }).lesson, null, 'the same rule planDay applies');
  const checkpoint = { ...next('vienna', 'foundation'), kind: 'checkpoint' as const, step: 'recall' as const };
  assert.deepEqual(toggle(backlog, ['london'], { next: checkpoint }).lesson, { courseId: 'vienna', kind: 'checkpoint', key: 'foundation' }, 'a checkpoint isn’t held back');
});

test('a day begins with its first Recall answer, or a morning position answered another way', () => {
  assert.equal(isDayBegun({ recallAnswers: 0, morningAnswered: 0 }), false);
  assert.equal(isDayBegun({ recallAnswers: 1, morningAnswered: 0 }), true, 'a Recall answer, even of a move learned today');
  assert.equal(isDayBegun({ recallAnswers: 0, morningAnswered: 2 }), true, 'a Drill that answered morning positions');
});

test('before the day is begun it is recorded again; a day of the same shape keeps its quests exactly', () => {
  const fresh = recorded(['p0'], next('vienna', 'nc6'));
  const paused = toggle(record, ['london'], { next: next('vienna', 'nc6'), fresh: { ...fresh, quests: ['recall', 'plan', 'rush-combo'] } });
  assert.deepEqual(paused, { ...fresh, quests: record.quests });
  const resumed = toggle(paused, [], { next: next('london', 'jobava'), fresh: recorded(record.morning, next('london', 'jobava')) });
  assert.deepEqual(resumed, record, 'pause then resume: the day as it was');
});

test('R2-1: pausing the only course with moves due leaves no round, so "Finish your Recall round" gives way', () => {
  const fresh = recorded([], next('vienna', 'nc6'));
  assert.deepEqual(fresh.rounds, []);
  const paused = toggle(record, ['london'], { next: next('vienna', 'nc6'), fresh });
  assert.ok(!paused.quests.includes('recall'), `no round, no round quest: ${paused.quests}`);
  assert.ok(isClearable(paused));
  assert.ok(paused.quests.includes('lesson'), 'the lesson quest still applies, so it stays');
  assert.equal(paused.quests.filter((q) => record.quests.includes(q)).length, 2, 'only the quest that no longer applies moves');
  const keptCleared = toggle(record, ['london'], { next: next('vienna', 'nc6'), fresh, cleared: ['recall'] });
  assert.ok(keptCleared.quests.includes('recall'), 'cleared already, it stays cleared');
  assert.equal(new Set(keptCleared.quests).size, 3);
  const resumed = toggle(paused, [], { next: next('london', 'jobava'), fresh: recorded(record.morning, next('london', 'jobava')) });
  assert.deepEqual(resumed.quests, record.quests, 'resumed: the quests as they were');
});

test('R2-2: before the day is begun, pausing the lesson’s course with no stand-in swaps "Finish today’s lesson" for the plan', () => {
  const fresh = recorded(record.morning, null);
  const paused = toggle(record, ['london'], { next: null, fresh });
  assert.equal(paused.lesson, null);
  assert.ok(!paused.quests.includes('lesson') && paused.quests.includes('plan'), `${paused.quests}`);
  assert.ok(isClearable(paused));
  assert.ok(toggle(record, ['london'], { next: null, fresh, cleared: ['lesson'] }).quests.includes('lesson'), 'a cleared lesson quest stays');
  const resumed = toggle(paused, [], { next: next('london', 'jobava'), fresh: recorded(record.morning, next('london', 'jobava')) });
  assert.deepEqual(resumed, record, 'resumed: lesson and quests as they were');
});

test('R2-3: a course started over leaves today’s record, the lesson kept aside included', () => {
  const paused = toggle(record, ['london'], { next: next('vienna', 'nc6') });
  const reset = toggle(paused, [], { next: next('vienna', 'nc6'), reset: 'london' });
  assert.deepEqual(reset.lesson, { courseId: 'vienna', kind: 'lesson', key: 'nc6' }, 'the stand-in stays the day’s lesson');
  assert.equal(reset.pausedLesson, undefined, 'the old London lesson is not brought back');
  assert.ok(isDayRecord(reset));
  // The day's own lesson in the reset course: the next thing stands in, or the day loses its lesson and the quest gives way.
  assert.deepEqual(toggle(record, [], { next: next('vienna', 'nc6'), reset: 'london' }).lesson, { courseId: 'vienna', kind: 'lesson', key: 'nc6' });
  const bare = toggle(record, [], { next: null, reset: 'london' });
  assert.equal(bare.lesson, null);
  assert.ok(isClearable(bare), `${bare.quests}`);
  // Hidden while paused, then reset: the same.
  assert.equal(toggle(record, [], { next: null, reset: 'london' }).lesson, null);
  assert.equal(toggle(record, [], { next: next('vienna', 'nc6'), reset: 'carokann' }), record, 'another course reset: nothing changes');
});

test('R4-1: a change of round size between a pause and its resume keeps the lesson set aside', () => {
  const day: DayRecord = { ...record, morning: positions(30), rounds: [20] };
  const paused = toggle(day, ['london'], { next: next('vienna', 'nc6') });
  assert.deepEqual(paused.pausedLesson, day.lesson);
  const resized = replanDay(paused, { size: 40, next: next('vienna', 'nc6'), finished: null, isBegun: false, quests: (shape) => questsAfter(USER, DAY, shape, paused.quests, new Set()) });
  assert.deepEqual(resized.rounds, [30]);
  assert.deepEqual(resized.pausedLesson, day.lesson, 'the rebuilt record still holds the London lesson');
  const resumed = toggle(resized, [], { next: next('london', 'jobava') });
  assert.deepEqual(resumed.lesson, day.lesson, 'resumed: the London lesson is back');
  assert.equal(resumed.pausedLesson, undefined);
  assert.deepEqual(resumed.quests, day.quests);
});

test('R3-1: a day of stretch quests only gets its own quests back after a resume and a pause', () => {
  const stretch = { hasRound: false, hasLesson: false };
  const before = picked(stretch);
  assert.ok(before.every((q) => !['recall', 'lesson', 'plan', 'clean-drill'].includes(q)), `${before}`);
  const resumed = questsAfter(USER, DAY, { hasRound: true, hasLesson: true }, before, new Set());
  assert.deepEqual(questsAfter(USER, DAY, stretch, resumed, new Set()), before, 'each quest back in its own slot');
});

test('quests for a new shape: every one clearable, none twice, the cleared ones kept, for many learners', () => {
  const shapes: DayShape[] = [true, false].flatMap((hasRound) => [true, false].map((hasLesson) => ({ hasRound, hasLesson })));
  for (let u = 0; u < 200; u++) {
    const user = `learner-${u}`;
    for (const from of shapes) {
      const before = questsFor(user, DAY, from).map((q) => q.id);
      for (const to of shapes) {
        for (const cleared of [[], [before[0]], before]) {
          const after = questsAfter(user, DAY, to, before, new Set(cleared));
          assert.equal(new Set(after).size, 3, `${user}: three different quests`);
          for (const q of cleared) assert.ok(after.includes(q), `${user}: cleared ${q} kept`);
          const day = { ...record, rounds: to.hasRound ? [2] : [], lesson: to.hasLesson ? record.lesson : null, quests: after };
          assert.ok(isClearable(day, cleared), `${user} ${JSON.stringify(from)} → ${JSON.stringify(to)}: ${after}`);
          if (from.hasRound === to.hasRound && from.hasLesson === to.hasLesson) assert.deepEqual(after, before, 'the same shape keeps them');
          if (!cleared.length) assert.deepEqual(questsAfter(user, DAY, from, after, new Set()), before, `${user} ${JSON.stringify(from)} → ${JSON.stringify(to)} and back`);
        }
      }
    }
  }
});

test('with nothing to do, Home says so without claiming every chapter is done', () => {
  const round = todayRound({ rounds: [], loadLeft: 0, clearedAt: null, due: 0, answeredAt: [], size: 20 });
  const day = { round, dueCourses: [], lesson: null, isHeldBack: false, next: null, tomorrow: null, done: [] };
  assert.equal(headline({ ...day, pausedCount: 0 }), 'Every chapter is done and nothing is due.');
  assert.equal(headline({ ...day, pausedCount: 2 }), 'Nothing is due in the courses you practise daily.');
});

test('quests send the learner into no paused course', () => {
  const door = (id: string, what: string) => ({ href: `/openings/${id}/${what}`, where: `${id} ${what}` });
  const course = (courseId: string, extra: Partial<QuestCourse> = {}): QuestCourse => ({
    courseId,
    isStarted: true,
    isRepertoire: true,
    isPractisedToday: false,
    lesson: door(courseId, 'learn'),
    step: door(courseId, 'step'),
    ...extra,
  });
  const courses = [course('carokann'), course('vienna'), course('london'), course('jobava', { isStarted: false })];
  const learned = ['london', 'vienna', 'carokann'].map((courseId, i) => ({ courseId, courseName: courseId, chapter: 1, slug: `c${i}`, isDrilledClean: false, isAced: false }));

  const all = courseDoors(courses, learned, { resume: 'london', paused: new Set() });
  assert.deepEqual(all.lesson, door('london', 'learn'), 'the course played last comes first');
  assert.deepEqual(all.untouched.map((d) => d.href), ['carokann', 'vienna', 'london', 'jobava'].map((id) => `/openings/${id}/step`));

  const paused = courseDoors(courses, learned, { resume: 'london', paused: new Set(['london', 'carokann']) });
  assert.deepEqual(paused.lesson, door('vienna', 'learn'), 'the next lesson comes from a course still in daily practice');
  assert.deepEqual(paused.untouched.map((d) => d.href), ['/openings/vienna/step', '/openings/jobava/step']);
  assert.deepEqual(paused.learned.map((c) => c.courseId), ['vienna'], 'drill and quiz quests pick from the courses in daily practice');

  const none = courseDoors(courses, learned, { resume: null, paused: new Set(courses.map((c) => c.courseId)) });
  assert.deepEqual(none, { lesson: null, learned: [], untouched: [] });
});

test('the migration only adds: one table, keyed per learner and course, gone with its learner', () => {
  const migration = readFileSync(path.join(import.meta.dirname, '../db/migrations/019_course_pauses.sql'), 'utf8');
  assert.match(migration, /create table course_pauses/);
  assert.match(migration, /references "user" \("id"\) on delete cascade/);
  assert.match(migration, /primary key \(user_id, opening_id\)/);
  assert.doesNotMatch(migration, /\b(drop|alter|update)\b|delete from/i, 'additive only');
});
