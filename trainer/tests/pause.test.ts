import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { courseDoors, type QuestCourse } from '../src/lib/quests.ts';
import { courseCards, lineCards } from '../src/lib/recall.ts';
import { dueByCourse, heldCards, roundCards, type DeckCard } from '../src/lib/round.ts';
import { headline, isDayRecord, planDay, todayRound, withoutPausedLesson, type DayRecord, type NextStep } from '../src/lib/today.ts';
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
const record: DayRecord = { morning: ['p0', 'p1'], rounds: [2], lesson: { courseId: 'london', kind: 'lesson', key: 'jobava' }, isHeldBack: false, quests: ['recall', 'lesson', 'rush-15'] };

test('a begun day keeps its rounds, and a paused course’s lesson gives way to one still in daily practice', () => {
  const isPaused = (id: string) => id === 'london';
  const swapped = withoutPausedLesson(record, { next: next('vienna', 'nc6'), isPaused, isLessonDone: false });
  assert.deepEqual(swapped, { ...record, lesson: { courseId: 'vienna', kind: 'lesson', key: 'nc6' } });
  assert.ok(isDayRecord(swapped), 'still a record the day reads');
  assert.deepEqual(withoutPausedLesson(record, { next: null, isPaused, isLessonDone: false }), { ...record, lesson: null }, 'no other course has one: no lesson');
  assert.equal(withoutPausedLesson(record, { next: next('vienna', 'nc6'), isPaused, isLessonDone: true }), record, 'done today, it stays the day’s, ticked');
  assert.equal(withoutPausedLesson(record, { next: next('vienna', 'nc6'), isPaused: (id) => id === 'carokann', isLessonDone: false }), record, 'another course paused: nothing changes');
  const held = { ...record, lesson: null, isHeldBack: true };
  assert.equal(withoutPausedLesson(held, { next: next('vienna', 'nc6'), isPaused, isLessonDone: false }), held, 'a lesson held back stays held back');
});

test('with nothing to do, Home says so without claiming every chapter is done', () => {
  const round = todayRound({ rounds: [], loadLeft: 0, clearedAt: null, due: 0, answeredAt: [], size: 20 });
  const day = { round, dueCourses: [], lesson: null, isHeldBack: false, next: null, tomorrow: null, done: [] };
  assert.equal(headline({ ...day, paused: 0 }), 'Every chapter is done and nothing is due.');
  assert.equal(headline({ ...day, paused: 2 }), 'Nothing is due in the courses you practise daily.');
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

test('the pause action checks who asks and what for, then replans the day and refreshes every page', () => {
  const actions = readFileSync(path.join(import.meta.dirname, '../src/app/actions.ts'), 'utf8');
  const body = actions.match(/export async function setCoursePaused\([^)]*\) \{([^]*?)\n\}/)?.[1];
  assert.ok(body, 'setCoursePaused is a server action in actions.ts');
  const order = ['await requireUser()', 'z.string().parse(openingId)', 'hasOpening(id)', 'await savePause(user.id, id, z.boolean().parse(isPaused))', 'await replanToday(user.id)', "revalidatePath('/', 'layout')"];
  let from = 0;
  for (const step of order) {
    const i = body.indexOf(step, from);
    assert.ok(i >= 0, `the action does ${step}, after what comes before it`);
    from = i;
  }
  const migration = readFileSync(path.join(import.meta.dirname, '../db/migrations/019_course_pauses.sql'), 'utf8');
  assert.match(migration, /create table course_pauses/);
  assert.match(migration, /references "user" \("id"\) on delete cascade/);
  assert.match(migration, /primary key \(user_id, opening_id\)/);
  assert.doesNotMatch(migration, /\b(drop|alter|update)\b|delete from/i, 'additive only');
});
