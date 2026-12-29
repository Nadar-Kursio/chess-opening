import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { chapters } from '../src/lib/course.ts';
import {
  afterLesson,
  afterRound,
  anotherRound,
  backlogNote,
  boardCaption,
  checkpointMinutes,
  clubPercent,
  clubShare,
  countWord,
  dayAction,
  dayCounts,
  dayDone,
  dayProgress,
  dayStatus,
  finishDrill,
  finishedFrom,
  headline,
  isDayRecord,
  later,
  liveNext,
  movedPiece,
  nextStepOf,
  pathDone,
  pickCourse,
  partMinutes,
  planAction,
  planDay,
  recallMinutes,
  replanDay,
  roundChoice,
  roundLimit,
  roundNow,
  roundsDone,
  shortName,
  stepMinutes,
  todayNextHref,
  todayPlan,
  todayRound,
  type DayRecord,
  type NextStep,
  type PlanKey,
  type RecallDay,
  type Tick,
  type TodayInput,
} from '../src/lib/today.ts';
import { questsAfter, questsFor, type DayShape } from '../src/lib/quests.ts';
import type { RoundSize } from '../src/lib/recall.ts';
import type { Opening } from '../src/lib/types.ts';
import { coursePath, lessonDays, noProgress, walkPath } from '../src/lib/units.ts';

const drill = {
  courseId: 'london',
  key: 'ne5-attack',
  slug: 'ne5-attack',
  courseName: 'London System',
  kind: 'lesson' as const,
  chapter: 1,
  chapterName: 'Main Line vs ...e6: The Ne5 Attack',
  step: 'drill' as const,
  isLearnedToday: true,
  href: '/openings/london/ne5-attack/drill',
  label: 'Continue the lesson',
  minutes: 2,
};
const lesson = { ...drill, key: 'jobava', slug: 'jobava', chapter: 3, chapterName: 'The Jobava', step: 'learn' as const, isLearnedToday: false, href: '/openings/london/jobava/learn', label: 'Start the lesson', minutes: 3 };
const checkpoint = {
  ...drill,
  key: 'foundation',
  kind: 'checkpoint' as const,
  chapterName: 'Foundation checkpoint',
  partPhrase: 'the Foundation checkpoint',
  step: 'recall' as const,
  isLearnedToday: false,
  href: '/openings/london/checkpoint/foundation',
  label: 'Take the checkpoint',
  minutes: 4,
};
const MORNING = Date.parse('2026-12-11T08:00:00Z');
/** `n` Recall answers ten seconds apart from `from`. */
const answers = (n: number, from = MORNING) => Array.from({ length: n }, (_, i) => from + i * 10_000);
const positions = (n: number) => Array.from({ length: n }, (_, i) => `p${i}`);
type Day = RecallDay & { load: number };
/**
 * A day whose due moves were all due this morning: `due` still to answer, `answered` in Recall and
 * `graded` by a lesson since, so the morning load is the three together, rounds recorded from it.
 */
const day = (due: number, answered: number | number[] = 0, size: RoundSize = 20, graded = 0): Day => {
  const answeredAt = typeof answered === 'number' ? answers(answered) : answered;
  const load = due + answeredAt.length + graded;
  return { load, rounds: planDay({ morning: positions(load), size, next: null, finished: null }).rounds, loadLeft: due, clearedAt: null, due, answeredAt, size };
};
const planned = (courseId: string, key: string) => ({ courseId, kind: 'lesson' as const, key });
const lessonToday = pathDone('london', 'London System', { kind: 'lesson', key: 'jobava', name: 'The Jobava', chapter: 2, at: new Date('2026-12-11T09:00:00Z') }, planned('london', 'jobava'));
/**
 * The day as daily.ts records and ticks it: its lesson planned from `next` as the day began, open
 * until a tick for it; `next` stays the course's next thing for what comes after.
 */
const input = (d: Day, next: TodayInput['next'] = lesson, done: Tick[] = [], morningNext = next): TodayInput => {
  const record = planDay({ morning: positions(d.load), size: d.size, next: morningNext, finished: null });
  const isTicked = done.some((t) => t.kind !== 'round' && !t.isExtra);
  return {
    round: todayRound(d),
    dueCourses: ['London System', 'Scandinavian Defence', 'Sicilian Defence'],
    lesson: record.lesson && !isTicked ? next : null,
    isHeldBack: record.isHeldBack,
    next,
    tomorrow: null,
    done,
    pausedCount: 0,
  };
};

test('today’s round is the round size less what was answered today, never more than is due', () => {
  assert.deepEqual(todayRound(day(97)), { left: 20, rest: 77, isDone: false, isBacklog: true, second: 20, another: 20 });
  assert.equal(todayRound(day(97, 12)).left, 8, 'a round cut short picks up where it stopped');
  assert.equal(todayRound(day(7)).left, 7, 'never more than is due');
  const done = todayRound(day(30, 20));
  assert.equal(done.left, 0);
  assert.ok(done.isDone);
  assert.equal(done.rest, 30);
  assert.equal(done.another, 20);
  assert.ok(!todayRound(day(0)).isDone, 'nothing due and nothing answered is not a finished round');
  assert.ok(todayRound(day(0, 5)).isDone);
});

test('a round of everything is everything due', () => {
  assert.deepEqual(todayRound(day(97, 0, null)), { left: 97, rest: 0, isDone: false, isBacklog: false, second: 0, another: 0 });
  assert.ok(todayRound(day(0, 30, null)).isDone);
});

test('a backlog past three rounds asks a second round, and only until two are done', () => {
  assert.ok(!todayRound(day(60)).isBacklog, 'three rounds exactly is no backlog');
  assert.ok(todayRound(day(61)).isBacklog);
  assert.equal(todayRound(day(77, 20)).second, 20, 'after the first round, the second');
  assert.equal(todayRound(day(72, 25)).second, 15, 'what is left of the second');
  assert.equal(todayRound(day(65, 40)).second, 0, 'two rounds done: that is the day');
});

test('a Drill that grades due moves doesn’t take the second round away either', () => {
  const afterDrill = todayRound(day(56, 0, 20, 9));
  assert.ok(afterDrill.isBacklog);
  assert.equal(afterDrill.second, 20);
  assert.ok(!todayRound(day(51, 0, 20, 9)).isBacklog, '60 in the morning is no backlog, however it was answered');
});

test('a backlog is the day’s load, so playing the first round doesn’t take the second away', () => {
  for (let due = 61; due <= 80; due++) {
    const morning = todayRound(day(due));
    assert.ok(morning.isBacklog, `${due} due`);
    assert.equal(morning.second, 20, `${due} due: a second round promised`);
    const afterFirst = todayRound(day(due - 20, 20));
    assert.ok(afterFirst.isBacklog, `${due} due, round one played`);
    assert.equal(afterFirst.left, 0);
    assert.equal(afterFirst.second, 20, `${due} due: the second round is still there`);
    assert.ok(!afterFirst.isDone);
    const midSecond = todayRound(day(due - 25, 25));
    assert.equal(roundNow(midSecond), 15, `${due} due: what is left of the second round`);
    const afterSecond = todayRound(day(due - 40, 40));
    assert.equal(roundNow(afterSecond), 0);
    assert.ok(afterSecond.isDone, `${due} due: done after two rounds`);
    // Quitting after five keeps the lesson held back.
    assert.ok(todayRound(day(due - 5, 5)).isBacklog);
  }
  assert.ok(!todayRound(day(40, 20)).isBacklog, '60 in the morning is no backlog');
});

test('under a backlog, today’s Recall is done only after the second round', () => {
  const afterFirst = todayRound(day(77, 20));
  assert.equal(afterFirst.left, 0);
  assert.ok(!afterFirst.isDone, 'the second round is still to play');
  assert.equal(roundNow(afterFirst), 20, 'the badge and the page show the second round');
  assert.ok(todayRound(day(57, 40)).isDone);
  assert.equal(roundNow(todayRound(day(57, 40))), 0);
});

test('the day’s Recall session asks the round to play now, else another round of the learner’s size', () => {
  assert.equal(roundLimit(todayRound(day(97)), 20), 20);
  assert.equal(roundLimit(todayRound(day(97, 12)), 20), 8, 'what is left of the round');
  assert.equal(roundLimit(todayRound(day(77, 20)), 20), 20, 'a backlog’s second round');
  assert.equal(roundLimit(todayRound(day(30, 20)), 20), 20, 'the day’s round done: another of the same size');
  assert.equal(roundLimit(todayRound(day(30, 20, null)), null), 30, 'a round of everything');
  assert.equal(roundLimit(todayRound(day(0, 20)), null), Infinity);
});

test('round sizes have their own names, apart from the daily goal’s', () => {
  assert.deepEqual([10, 20, 40, null].map((n) => roundChoice(n).label), ['Quick', 'Standard', 'Long', 'All']);
  assert.equal(anotherRound(20), 'Another round of 20');
});

test('a backlog moves the new lesson out of the plan and says why', () => {
  const plan = todayPlan(input(day(97)));
  assert.deepEqual(
    plan.map((p) => [p.kind, p.title]),
    [
      ['round', 'Recall 20 moves'],
      ['round', 'A second round of 20 moves'],
    ],
  );
  assert.equal(backlogNote(input(day(97))), '97 moves are due, so Recall comes before anything new today.');
  assert.equal(backlogNote(input(day(40))), null);
  assert.ok(backlogNote(input(day(97), drill)), 'a second round says why, whatever comes after it');
  // A lesson learned anyway on a backlog day stays out of the plan, its Drill too.
  assert.deepEqual(todayPlan(input(day(97), drill)).map((p) => p.kind), ['round', 'round']);
  assert.deepEqual(later(input(day(97))), { next: lesson, why: 'backlog' });
  assert.equal(todayPlan(input(day(65, 40))).length, 0, 'two rounds done, lesson still held: done for today');
  assert.equal(headline(input(day(65, 40))), 'Done for today.');
});

test('the plan runs the Recall round, then the next step, each with its minutes', () => {
  const plan = todayPlan(input(day(25)));
  assert.deepEqual(
    plan.map((p) => p.kind),
    ['round', 'learn'],
  );
  assert.equal(plan[0].sub, 'London System, Scandinavian Defence and 1 more, most likely forgotten first');
  assert.equal(plan[0].minutes, 4);
  assert.equal(plan[1].href, '/openings/london/jobava/learn');
  assert.deepEqual(planAction(plan[0]), { href: '/recall/session', label: 'Recall 20 moves' });
  assert.deepEqual(planAction(plan[1]), { href: '/openings/london/jobava/learn', label: 'Next: London System, chapter 3' });
  assert.equal(plan[1].where, 'London System, chapter 3');
  assert.equal(plan[1].sub, 'Learn · London System, chapter 3');
  assert.equal(todayPlan(input(day(25), drill))[0].where, 'London System, chapter 1 · Drill');
  assert.equal(todayPlan(input(day(0), null)).length, 0);
});

test('a Recall round’s end screen hands on to the plan’s next item', () => {
  assert.equal(afterRound(input(day(25)), 20, day(25))[0].kind, 'learn');
  const backlog = afterRound(input(day(97)), 20, day(97));
  assert.equal(backlog[0].title, 'A second round of 20 moves');
  assert.equal(afterRound(input(day(97, 20)), 20, day(97, 20)).length, 0, 'after the second round, done for today');
  const test = afterRound(input(day(25), { ...drill, step: 'recall' }), 20, day(25))[0];
  assert.equal(test.kind, 'recall', 'a chapter’s Test is a step, not another round');
  assert.equal(test.where, 'London System, chapter 1 · Test');
});

test('a checkpoint is planned and named as one, and a backlog never holds it back', () => {
  const [, item] = todayPlan(input(day(25), checkpoint));
  assert.equal(item.kind, 'checkpoint');
  assert.equal(item.title, 'Foundation checkpoint');
  assert.equal(item.href, '/openings/london/checkpoint/foundation');
  assert.equal(item.where, 'London System, Foundation checkpoint');
  assert.equal(item.sub, 'Lines from memory and quiz positions · London System');
  assert.equal(headline(input(day(3), checkpoint)), 'Three moves to recall, then the Foundation checkpoint in London System.');
  assert.deepEqual(
    todayPlan(input(day(97), checkpoint)).map((p) => p.kind),
    ['round', 'round', 'checkpoint'],
  );
  assert.equal(backlogNote(input(day(97), checkpoint)), '97 moves are due, so Recall comes before anything new today.', 'the second round still says why');
});

// The Caro-Kann's Foundation in parts, its lessons and part 1 passed yesterday: the plan's step is part 2, built as daily.ts builds it.
const ROOT = process.env.CONTENT_DIR ?? path.join(import.meta.dirname, '..', 'content');
const caroKann = JSON.parse(readFileSync(path.join(ROOT, 'openings', 'carokann.json'), 'utf8')) as Opening;
const caroPath = coursePath(caroKann.progression.stages, chapters(caroKann));
const [caroP1, caroP2] = caroPath.units[0].parts;
const caroDays = lessonDays('UTC', new Date(MORNING));
const caroLines = new Map(
  caroPath.units[0].chapters.map((ch) => {
    const at = '2026-12-10T10:00:00Z';
    return [ch.slug, { ...noProgress(ch.slug), learned_at: at, drilled_at: at, ...(caroP1.chapters.includes(ch) ? { recalled_at: at, quizzed_at: at } : {}) }];
  }),
);
const caroNext = walkPath(caroKann.id, caroPath, caroLines, caroDays).next!;
const caroChapter = chapters(caroKann).find((ch) => ch.slug === caroNext.slug)!;
const part2 = nextStepOf({ id: caroKann.id, name: caroKann.name }, caroChapter, caroKann.lines[caroChapter.index], caroNext, caroLines, caroDays);
const plain = (s: string | undefined) => s?.replace(/\u00a0/g, ' ');
const of = caroPath.units[0].parts.length;

test('a checkpoint part is the day’s lesson, named with its part, with its own minutes', () => {
  assert.equal(part2.kind, 'checkpoint');
  assert.equal(part2.key, 'foundation/2');
  assert.equal(part2.minutes, partMinutes(caroP2, caroLines));
  const [, item] = todayPlan(input(day(25), part2));
  assert.equal(item.kind, 'checkpoint');
  assert.equal(plain(item.title), `Foundation checkpoint · part 2 of ${of}`);
  assert.equal(item.href, '/openings/carokann/checkpoint/foundation/2');
  assert.equal(plain(item.where), `${caroKann.name}, Foundation checkpoint · part 2 of ${of}`);
  assert.equal(item.minutes, part2.minutes);
  assert.equal(plain(planAction(item).label), `Next: ${caroKann.name}, Foundation checkpoint · part 2 of ${of}`);
  assert.equal(plain(headline(input(day(3), part2))), `Three moves to recall, then part 2 of the Foundation checkpoint in ${caroKann.name}.`);
  assert.equal(plain(headline(input(day(0, 20), part2))), `Up next: part 2 of the Foundation checkpoint in ${caroKann.name}.`);
});

test('the day records a part by its own key, and still reads a record that names the whole unit', () => {
  const record = { ...planDay({ morning: positions(3), size: 20, next: part2, finished: null }), quests: ['recall', 'lesson', 'rush-runs'] };
  assert.deepEqual(record.lesson, { courseId: 'carokann', kind: 'checkpoint', key: 'foundation/2' });
  assert.ok(isDayRecord(record));
  const before = { ...record, lesson: { courseId: 'carokann', kind: 'checkpoint', key: 'foundation' } };
  assert.ok(isDayRecord(before), 'a record from before parts is kept, so the day keeps its ticks');
  // An end screen hands on by the part's key, and /today/next reads it back.
  const finished = { courseId: 'carokann', kind: 'checkpoint' as const, key: 'foundation/2' };
  assert.deepEqual(finishedFrom(new URL(todayNextHref(finished), 'http://x').searchParams), finished);
  assert.equal(liveNext(input(day(0, 20), part2), finished), '/', 'the part was the day: Home');
  assert.equal(liveNext(input(day(25), part2), finished), '/recall/session');
  // Passed, it ticks as the day's lesson, and the quests count it as the lesson and a checkpoint.
  const tick = pathDone('carokann', caroKann.name, { kind: 'checkpoint', key: 'foundation/2', name: part2.chapterName, at: new Date(MORNING) }, finished);
  assert.deepEqual(tick, { kind: 'checkpoint', title: part2.chapterName, sub: `Passed · ${caroKann.name}`, at: MORNING, isExtra: false });
  const counts = dayCounts(input(day(0, 20), part2, dayDone(roundsDone(day(0, 20)), [tick])));
  assert.deepEqual([counts.lessons, counts.checkpoints, counts.planDone], [1, 1, 1]);
  // Another part of the same unit is not the day's.
  assert.ok(pathDone('carokann', caroKann.name, { kind: 'checkpoint', key: 'foundation/3', name: 'x', at: new Date(MORNING) }, finished).isExtra);
});

test('Home picks up the course played last, else one started, else the first repertoire course, today and tomorrow alike', () => {
  const courses = [
    { id: 'trap', isTrap: true, today: true, tomorrow: true },
    { id: 'waits', isTrap: false, today: false, tomorrow: true, isStarted: true },
    { id: 'lesson', isTrap: false, today: true, tomorrow: true, isStarted: true },
    { id: 'done', isTrap: false, today: false, tomorrow: false, isStarted: true },
    { id: 'new', isTrap: false, today: true, tomorrow: true },
  ];
  const order = (recent: string) => ({ isRecent: (c: (typeof courses)[number]) => c.id === recent, isStarted: (c: (typeof courses)[number]) => !!c.isStarted, isRepertoire: (c: (typeof courses)[number]) => !c.isTrap });
  assert.equal(pickCourse(courses, order('lesson'), (c) => c.today)?.id, 'lesson', 'the course played last');
  // The course played last is complete: today goes to a started course with something today, and
  // tomorrow to the first started course with anything, a part waiting for tomorrow included.
  assert.equal(pickCourse(courses, order('done'), (c) => c.today)?.id, 'lesson');
  assert.equal(pickCourse(courses, order('done'), (c) => c.tomorrow)?.id, 'waits');
  assert.equal(pickCourse(courses.filter((c) => !c.isStarted), order('none'), (c) => c.today)?.id, 'new', 'nothing started: the first repertoire course');
  assert.equal(pickCourse(courses, order('none'), () => false), null);
});

test('a lesson half done comes before the Recall round', () => {
  const plan = todayPlan(input(day(25), drill));
  assert.deepEqual(plan.map((p) => p.kind), ['drill', 'round']);
  assert.equal(headline(input(day(25), drill)), 'Finish your London System drill, then 20 moves to recall.');
  assert.equal(headline(input(day(0), drill)), 'Finish your London System drill.');
});

test('the day ends: once a lesson or checkpoint is finished and the round is done, nothing new is planned', () => {
  // The lesson is done, the round isn't: the round is what is left.
  assert.deepEqual(todayPlan(input(day(25), lesson, [lessonToday])).map((p) => p.kind), ['round']);
  assert.equal(headline(input(day(25), lesson, [lessonToday])), '20 moves to recall.');
  // Both done: done for today, and the next lesson waits as a quiet way to keep going.
  const done = input(day(5, 20), lesson, [lessonToday]);
  assert.deepEqual(todayPlan(done), []);
  assert.equal(headline(done), 'Done for today.');
  assert.deepEqual(later(done), { next: lesson, why: 'done' });
  assert.equal(headline(input(day(0), lesson, [lessonToday])), 'Done for today.', 'nothing due either');
  assert.equal(later(input(day(25))), null, 'nothing held back while the lesson is planned');
});

test('the day’s lesson’s end hands on to today’s Recall, else Done for today, with the path beside it', () => {
  const path = { href: '/openings/london/jobava/learn', label: 'Next: chapter 3, The Jobava' };
  const jobava = planned('london', 'jobava');
  const live = { href: '/today/next?after=lesson&course=london&kind=lesson&key=jobava', reload: true };
  assert.deepEqual(afterLesson(input(day(25)), path, jobava), { ...live, label: 'Recall 20 moves', also: path });
  assert.deepEqual(afterLesson(input(day(5, 20)), path, jobava), { href: '/', label: 'Done for today', also: path });
  assert.deepEqual(afterLesson(input(day(57, 20)), path, jobava), { ...live, label: 'A second round of 20 moves', also: path }, 'a backlog’s second round');
  assert.deepEqual(afterLesson(input(day(0)), null, jobava), { href: '/', label: 'Done for today' }, 'nothing more on the course today');
});

test('another course’s Drill, or a quiz, hands on to the day’s lesson still open, not to Done for today', () => {
  const caro = { courseId: 'carokann', kind: 'lesson' as const, key: 'advance' };
  const roundDone = input(day(5, 20));
  assert.deepEqual(afterLesson(roundDone, null, caro), {
    href: '/today/next?after=lesson&course=carokann&kind=lesson&key=advance',
    label: 'Next: London System, chapter 3',
    reload: true,
  });
  assert.equal(afterLesson(roundDone, null, null).label, 'Next: London System, chapter 3', 'a quiz finishes no lesson');
  assert.equal(liveNext(roundDone, caro), '/openings/london/jobava/learn');
  assert.equal(liveNext(roundDone, planned('london', 'jobava')), '/', 'the day’s own lesson: the day is done');
  const params = (href: string) => new URL(href, 'https://x').searchParams;
  assert.deepEqual(finishedFrom(params(todayNextHref(caro))), caro);
  assert.equal(finishedFrom(params(todayNextHref('round'))), 'round');
  assert.equal(finishedFrom(params(todayNextHref(null))), null);
});

test('the button an end screen shows lands on the plan as it is when tapped', () => {
  // A lesson just finished, its save perhaps not landed: never the lesson again, the round if any is left.
  assert.equal(liveNext(input(day(25), drill), planned('london', 'ne5-attack')), '/recall/session');
  assert.equal(liveNext(input(day(5, 20), drill), planned('london', 'ne5-attack')), '/', 'the round done too: Home');
  // A round just finished: the lesson, or Home.
  assert.equal(liveNext(input(day(25)), 'round'), '/openings/london/jobava/learn');
  assert.equal(liveNext(input(day(25), null), 'round'), '/');
  assert.equal(liveNext(input(day(25)), null), '/recall/session');
  assert.equal(todayNextHref('round'), '/today/next?after=round');
});

const vienna = (chapter: number, isLearnedToday = false) => ({
  courseId: 'vienna',
  key: `ch${chapter}`,
  slug: `ch${chapter}`,
  courseName: 'Vienna Game',
  kind: 'lesson' as const,
  chapter,
  chapterName: `Vienna chapter ${chapter}`,
  step: 'drill' as const,
  isLearnedToday,
  href: `/openings/vienna/ch${chapter}/drill`,
  label: 'Continue the lesson',
  minutes: 1,
});
/** A Vienna lesson finished today: the day's recorded one, or an extra. */
const viennaLesson = (chapter: number, at: number, isPlanned = true) =>
  pathDone('vienna', 'Vienna Game', { kind: 'lesson', key: `ch${chapter}`, name: `Vienna chapter ${chapter}`, chapter, at: new Date(at) }, isPlanned ? planned('vienna', `ch${chapter}`) : null);
/**
 * The learner's day as daily.ts reads it: 65 due this morning, a round of 20, and what they have done
 * since. A Drill grades its due moves (`graded`). `morningNext` is what the day began with.
 */
const viennaDay = (answeredAt: number[], next: TodayInput['next'], lessons: Tick[] = [], graded = lessons.length ? 9 : 0, morningNext = next): TodayInput => {
  const d = day(65 - answeredAt.length - graded, answeredAt, 20, graded);
  return { ...input(d, next, dayDone(roundsDone(d), lessons), morningNext), dueCourses: ['Vienna Game'] };
};
const items = (t: TodayInput) => [...t.done.map((d) => `✓ ${d.title}`), ...todayPlan(t).map((p) => p.title)];

test('the user’s day: five chapters learned yesterday, 65 due, the Drill done before the rounds', () => {
  // Morning: the rounds, then the first chapter's Drill, whose Learn was yesterday. The note agrees.
  const morning = viennaDay([], vienna(1));
  assert.deepEqual(items(morning), ['Recall 20 moves', 'A second round of 20 moves', 'Vienna chapter 1']);
  assert.equal(backlogNote(morning), '65 moves are due, so Recall comes before anything new today.');
  assert.equal(headline(morning), '20 moves to recall, then a second round.');
  assert.equal(liveNext(morning, null), '/recall/session');

  // The Drill first, out of order: it is ticked, the rounds are still to do, and chapter 2 is not planned.
  const drilled = viennaLesson(1, MORNING + 3_600_000);
  const afterDrill = viennaDay([], vienna(2), [drilled]);
  assert.deepEqual(items(afterDrill), ['✓ Vienna chapter 1', 'Recall 20 moves', 'A second round of 20 moves']);
  assert.equal(headline(afterDrill), '20 moves to recall, then a second round.');
  assert.equal(backlogNote(afterDrill), '56 moves are due, so Recall comes before anything new today.', 'the Drill answered nine of them');
  assert.equal(liveNext(afterDrill, null), '/recall/session');
  assert.equal(liveNext(afterDrill, planned('vienna', 'ch1')), '/recall/session');
  assert.deepEqual(later(afterDrill), { next: vienna(2), why: 'done' }, 'chapter 2 is only a quiet way to keep going');

  // Halfway through the first round: nothing new is ticked, what is left of it is first.
  assert.deepEqual(items(viennaDay(answers(12, MORNING + 7_200_000), vienna(2), [drilled])), ['✓ Vienna chapter 1', 'Recall 8 moves', 'A second round of 20 moves']);

  // The first round, then the second: each is ticked in the order it was done.
  const afterFirst = viennaDay(answers(20, MORNING + 7_200_000), vienna(2), [drilled]);
  assert.deepEqual(items(afterFirst), ['✓ Vienna chapter 1', '✓ Recall 20 moves', 'A second round of 20 moves']);
  assert.equal(headline(afterFirst), 'One more Recall round before anything new.');
  const evening = viennaDay(answers(40, MORNING + 7_200_000), vienna(2), [drilled]);
  assert.deepEqual(items(evening), ['✓ Vienna chapter 1', '✓ Recall 20 moves', '✓ A second round of 20 moves']);
  assert.deepEqual(todayPlan(evening), []);
  assert.equal(headline(evening), 'Done for today.');
  assert.equal(backlogNote(evening), null);
  assert.equal(liveNext(evening, null), '/');
  assert.deepEqual(later(evening), { next: vienna(2), why: 'done' });
});

test('the same day in order: the rounds tick, then the Drill, and the list stays as it was', () => {
  const rounds = answers(40);
  const afterRounds = viennaDay(rounds, vienna(1));
  assert.deepEqual(items(afterRounds), ['✓ Recall 20 moves', '✓ A second round of 20 moves', 'Vienna chapter 1']);
  assert.equal(liveNext(afterRounds, 'round'), '/openings/vienna/ch1/drill');
  const done = viennaDay(rounds, vienna(2), [viennaLesson(1, rounds.at(-1)! + 60_000)]);
  assert.deepEqual(items(done), ['✓ Recall 20 moves', '✓ A second round of 20 moves', '✓ Vienna chapter 1']);
  assert.equal(headline(done), 'Done for today.');
});

test('a Learn finished today puts its Drill first; under a backlog or after the day’s lesson it is only a way to keep going', () => {
  assert.deepEqual(todayPlan(input(day(25), drill)).map((p) => p.kind), ['drill', 'round']);
  assert.equal(headline(input(day(25), drill)), 'Finish your London System drill, then 20 moves to recall.');
  // A backlog holds a new lesson back, and one learned anyway too.
  const anyway = viennaDay([], vienna(1, true));
  assert.deepEqual(items(anyway), ['Recall 20 moves', 'A second round of 20 moves']);
  assert.deepEqual(later(anyway), { next: vienna(1, true), why: 'drill' });
  assert.deepEqual(todayPlan(input(day(97), { ...drill, isLearnedToday: false })).map((p) => p.kind), ['round', 'round', 'drill'], 'an earlier day’s Drill is not new');
  // After the day's lesson, a Drill left from an extra Learn is never planned.
  assert.deepEqual(todayPlan(input(day(25), drill, [lessonToday])).map((p) => p.kind), ['round']);
  assert.deepEqual(later(input(day(25), drill, [lessonToday])), { next: drill, why: 'drill' });
});

test('no backlog and nothing done: the round, then the lesson, nothing ticked', () => {
  const fresh = input(day(25));
  assert.deepEqual(todayPlan(fresh).map((p) => p.kind), ['round', 'learn']);
  assert.equal(backlogNote(fresh), null);
});

test('rounds played today: each full round, a short last one only when it emptied what was due', () => {
  assert.deepEqual(roundsDone(day(30, 12)), [], 'a round cut short is not done');
  assert.deepEqual(
    roundsDone(day(10, 40)).map((r) => r.title),
    ['Recall 20 moves', 'Another round of 20'],
    'no backlog: the second is an extra round',
  );
  assert.deepEqual(roundsDone(day(0, 7)).map((r) => r.title), ['Recall 7 moves'], 'all that was due');
  assert.deepEqual(roundsDone(day(0, 27)).map((r) => r.title), ['Recall 20 moves', 'Another round of 7']);
  assert.equal(roundsDone(day(30, 20))[0].at, answers(20)[19], 'done at its last answer');
  assert.deepEqual(roundsDone(day(0, 30, null)).map((r) => r.title), ['Recall 30 moves']);
  assert.deepEqual(roundsDone(day(4, 30, null)), [], 'a round of everything with more due is not done');
  assert.deepEqual(pathDone('vienna', 'Vienna Game', { kind: 'checkpoint', key: 'foundation', name: 'Foundation checkpoint', at: new Date(MORNING) }, { courseId: 'vienna', kind: 'checkpoint', key: 'foundation' }), {
    kind: 'checkpoint',
    title: 'Foundation checkpoint',
    sub: 'Passed · Vienna Game',
    at: MORNING,
    isExtra: false,
  });
  assert.deepEqual(roundsDone(day(10, 40)).map((r) => r.isExtra), [false, true]);
  assert.deepEqual(roundsDone(day(57, 40)).map((r) => r.isExtra), [false, false], 'a backlog’s second round is in the plan');
});

test('the plan is the day’s goal: a ring of what it ticked against that and what is left, extras left out', () => {
  const fresh = input(day(25));
  assert.deepEqual(dayProgress(fresh), { ticked: 0, total: 2, isClear: false });
  assert.equal(dayStatus(dayProgress(fresh)), '0 of 2 done');
  assert.deepEqual(dayAction(fresh), { href: '/recall/session', label: 'Start today · about 7 min' });

  const rounds = answers(20);
  const roundDone = viennaDay(rounds, vienna(1));
  assert.deepEqual(dayProgress(roundDone), { ticked: 1, total: 3, isClear: false }, 'a backlog: the round, a second, the Drill');
  assert.equal(dayStatus(dayProgress(roundDone)), '1 of 3 done');
  assert.equal(dayAction(roundDone)!.label, 'Continue · about 5 min');

  const clear = viennaDay(answers(40), vienna(2), [viennaLesson(1, MORNING + 9_000_000)]);
  assert.deepEqual(dayProgress(clear), { ticked: 3, total: 3, isClear: true });
  assert.equal(dayStatus(dayProgress(clear)), 'Daily goal done');
  assert.equal(dayAction(clear), null, 'no gold button once the day is clear');

  // Keep going: a second lesson and a third round are ticked as extras, and the goal stays done.
  const d = day(5, 60, 20, 9);
  const keen: TodayInput = {
    ...viennaDay([], vienna(3)),
    round: todayRound(d),
    lesson: null,
    done: dayDone(roundsDone(d), [viennaLesson(2, MORNING + 9_500_000, false), viennaLesson(1, MORNING + 9_000_000)]),
  };
  assert.deepEqual(keen.done.filter((x) => x.isExtra).map((x) => x.title), ['Another round of 20', 'Vienna chapter 2']);
  assert.deepEqual(dayProgress(keen), { ticked: 3, total: 3, isClear: true });

  assert.equal(dayStatus(dayProgress(input(day(0), null))), null, 'nothing to do and nothing done: no ring');
});

test('the board picture is today’s lesson, opening it only when the gold button would; a held-back lesson or tomorrow’s never opens', () => {
  const caption = (t: TodayInput) => {
    const c = boardCaption(t);
    return c && { lead: plain(c.lead), isLink: c.isLink, step: c.step.href };
  };
  assert.deepEqual(caption(input(day(25))), { lead: 'Today’s lesson: London System, chapter 3', isLink: false, step: lesson.href }, 'the round comes first');
  assert.deepEqual(caption(input(day(0, 20))), { lead: 'Today’s lesson: London System, chapter 3', isLink: true, step: lesson.href });
  const learn = { ...vienna(1), step: 'learn' as const };
  assert.deepEqual(caption(viennaDay([], learn)), { lead: 'Vienna Game, chapter 1 · after Recall catches up', isLink: false, step: learn.href });
  assert.deepEqual(caption(viennaDay(answers(40), learn)), { lead: 'Up next tomorrow: Vienna Game, chapter 1', isLink: false, step: learn.href }, 'the backlog’s rounds done');
  const clear = viennaDay(answers(40), vienna(2), [viennaLesson(1, MORNING + 9_000_000)]);
  assert.deepEqual(caption(clear), { lead: 'Up next tomorrow: Vienna Game, chapter 2 · Drill', isLink: false, step: vienna(2).href });
  assert.equal(boardCaption(input(day(0), null)), null);
  // A part waiting for tomorrow before the path's next lesson is tomorrow's thing, pictured and named.
  const waiting = { ...input(day(0, 20), null), next: vienna(3), tomorrow: part2 };
  assert.deepEqual(caption(waiting), { lead: `Up next tomorrow: ${caroKann.name}, Foundation checkpoint · part 2 of ${of}`, isLink: false, step: part2.href });
  assert.deepEqual(caption({ ...waiting, next: null }), caption(waiting), 'the part is all the course has left');
});

test('a Drill left after an extra Learn is named the same under the board and in Keep going', () => {
  const extra = { ...vienna(2, true) };
  const anyway = viennaDay(answers(40), extra, [], 0, { ...vienna(2), step: 'learn' });
  assert.deepEqual(later(anyway), { next: extra, why: 'drill' });
  assert.equal(boardCaption(anyway)!.lead, finishDrill(extra));
  assert.equal(finishDrill(extra), 'Finish your drill: Vienna Game, chapter 2 · Drill');
});

test('the day’s record: rounds from the morning, the lesson unless a backlog holds a new one back', () => {
  assert.deepEqual(planDay({ morning: positions(25), size: 20, next: lesson, finished: null }), { morning: positions(25), rounds: [20], lesson: planned('london', 'jobava'), isHeldBack: false });
  const backlog = planDay({ morning: positions(97), size: 20, next: lesson, finished: null });
  assert.deepEqual([backlog.rounds, backlog.lesson, backlog.isHeldBack], [[20, 20], null, true]);
  assert.deepEqual(planDay({ morning: positions(97), size: 20, next: { ...drill, isLearnedToday: false }, finished: null }).lesson, planned('london', 'ne5-attack'), 'an earlier day’s Drill is not new');
  assert.deepEqual(planDay({ morning: positions(97), size: 20, next: checkpoint, finished: null }).lesson, { courseId: 'london', kind: 'checkpoint', key: 'foundation' });
  assert.deepEqual(planDay({ morning: positions(97), size: null, next: lesson, finished: null }).rounds, [97], 'a round of everything');
  assert.deepEqual(planDay({ morning: [], size: 20, next: lesson, finished: null }).rounds, [], 'nothing due this morning: no round');
  // Made late, on the day it first ships: a lesson already finished today is the day's.
  assert.deepEqual(planDay({ morning: positions(97), size: 20, next: lesson, finished: planned('london', 'ne5-attack') }).lesson, planned('london', 'ne5-attack'));
});

test('ticked against the record: answers fill the rounds in order, and a round with nothing left of the morning to ask ticks', () => {
  const recorded = (d: Partial<Day>): Day => ({ load: 0, rounds: [], loadLeft: 0, clearedAt: null, due: 0, answeredAt: [], size: 20, ...d });
  // A short round of the seven due this morning, then a Learn makes nine new moves due: still ticked.
  const short = recorded({ load: 7, rounds: [7], answeredAt: answers(7) });
  assert.deepEqual(roundsDone({ ...short, due: 9 }).map((t) => t.title), ['Recall 7 moves']);
  assert.deepEqual(todayRound({ ...short, due: 9 }), { left: 0, rest: 9, isDone: true, isBacklog: false, second: 0, another: 9 }, 'the new moves are another round');
  // The day's Drill answered every morning move before any Recall: the round ticks when it did, and the day can end.
  const drilled = recorded({ load: 3, rounds: [3], clearedAt: MORNING + 60_000 });
  assert.deepEqual(roundsDone(drilled).map((t) => [t.title, t.at]), [['Recall 3 moves', MORNING + 60_000]]);
  // A backlog's first round played, then a Drill answers the rest: the second ticks when the Drill did.
  const rest = recorded({ load: 70, rounds: [20, 20], answeredAt: answers(20), clearedAt: MORNING + 3_600_000 });
  assert.deepEqual(roundsDone(rest).map((t) => t.at), [answers(20)[19], MORNING + 3_600_000]);
  const day3 = input(drilled, lesson, dayDone(roundsDone(drilled), [lessonToday]));
  assert.deepEqual(dayProgress(day3), { ticked: 2, total: 2, isClear: true });
  // Part of it answered by a lesson: the round asks what is left.
  assert.equal(todayRound(recorded({ load: 12, rounds: [12], loadLeft: 3, due: 3 })).left, 3);
});

test('a change of round size plans the day again only while no round is begun, so a clear day never reopens', () => {
  const morning = positions(50);
  const quests = (shape: DayShape) => questsFor('learner-1', '2026-12-11', shape).map((q) => q.id);
  const record = { ...planDay({ morning, size: 20, next: lesson, finished: null }), quests: quests({ hasRound: true, hasLesson: true }) };
  const replan = (day: DayRecord, opts: { size: RoundSize; next: NextStep | null; finished: PlanKey | null; isBegun: boolean }, cleared: string[] = []) =>
    replanDay(day, { ...opts, quests: (shape) => questsAfter('learner-1', '2026-12-11', shape, day.quests, new Set(cleared)) });
  assert.deepEqual(record.rounds, [20]);
  // Begun (or done, the day clear): smaller or bigger, nothing changes.
  for (const size of [10, 40, null] as RoundSize[]) {
    assert.equal(replan(record, { size, next: lesson, finished: null, isBegun: true }), record, String(size));
  }
  // Not begun: planned again at the new size. With the lesson held back, "Finish today's lesson" gives way to the plan.
  const quick = replan(record, { size: 10, next: lesson, finished: null, isBegun: false });
  assert.deepEqual([quick.rounds, quick.lesson, quick.isHeldBack], [[10, 10], null, true], 'down a size: a backlog now, the lesson held back');
  assert.ok(!quick.quests.includes('lesson') && quick.quests.includes('plan'), `${quick.quests}`);
  assert.deepEqual(quick.quests.filter((q) => record.quests.includes(q)).length, 2, 'the other two stay');
  assert.ok(replan(record, { size: 10, next: lesson, finished: null, isBegun: false }, ['lesson']).quests.includes('lesson'), 'cleared, it stays');
  assert.deepEqual(replan(quick, { size: 20, next: lesson, finished: null, isBegun: false }), record, 'back to the old size: the day as it was');
  assert.deepEqual(replan(record, { size: 40, next: lesson, finished: null, isBegun: false }).quests, record.quests, 'the same shape keeps its quests');

  // A backlog day: up a size before any round, and the lesson is no longer held back.
  const backlog = { ...planDay({ morning: positions(97), size: 20, next: lesson, finished: null }), quests: quests({ hasRound: true, hasLesson: false }) };
  assert.deepEqual([backlog.rounds, backlog.isHeldBack], [[20, 20], true]);
  const long = replan(backlog, { size: 40, next: lesson, finished: null, isBegun: false });
  assert.deepEqual([long.rounds, long.lesson, long.isHeldBack, long.quests], [[40], planned('london', 'jobava'), false, quests({ hasRound: true, hasLesson: true })]);
  // The same once a round is begun: left as it is, the lesson still held back.
  assert.equal(replan(backlog, { size: 40, next: lesson, finished: null, isBegun: true }), backlog);

  // Another course's step came first (a quest's Drill): the day keeps its own lesson, only the rounds change.
  const caro = { ...lesson, courseId: 'carokann', key: 'advance', slug: 'advance', courseName: 'Caro-Kann Defence' };
  const kept = replan(record, { size: 10, next: caro, finished: planned('carokann', 'panov'), isBegun: false });
  assert.deepEqual([kept.rounds, kept.lesson, kept.isHeldBack, kept.quests], [[10, 10], record.lesson, record.isHeldBack, record.quests]);
});

test('a stored record is read only in the shape this code writes', () => {
  const record = { ...planDay({ morning: positions(25), size: 20, next: checkpoint, finished: null }), quests: ['recall', 'lesson', 'rush-runs'] };
  assert.ok(isDayRecord(record));
  assert.ok(isDayRecord({ ...record, lesson: null }));
  for (const bad of [null, {}, { ...record, rounds: undefined }, { ...record, rounds: [0] }, { ...record, quests: 'recall' }, { ...record, lesson: { courseId: 'london' } }, { ...record, isHeldBack: 'no' }]) {
    assert.ok(!isDayRecord(bad), JSON.stringify(bad));
  }
});

test('a clear day stays clear: a lesson after the day’s one, a course switch, or one learned anyway on a backlog day', () => {
  const nextLearn = { ...drill, key: 'barry', slug: 'barry', chapter: 4, chapterName: 'The Barry', isLearnedToday: true, href: '/openings/london/barry/drill' };
  const clear = input(day(0, 20), { ...lesson, chapter: 4 }, dayDone(roundsDone(day(0, 20)), [lessonToday]));
  assert.deepEqual(dayProgress(clear), { ticked: 2, total: 2, isClear: true });
  // "Up next", then Learn: its Drill is left, and the day doesn't reopen.
  const learned = { ...clear, next: nextLearn };
  assert.deepEqual(dayProgress(learned), { ticked: 2, total: 2, isClear: true });
  assert.equal(dayAction(learned), null);
  assert.equal(headline(learned), 'Done for today.');
  assert.deepEqual(later(learned), { next: nextLearn, why: 'drill' });
  const barry = pathDone('london', 'London System', { kind: 'lesson', key: 'barry', name: 'The Barry', chapter: 4, at: new Date('2026-12-11T18:00:00Z') }, planned('london', 'jobava'));
  const drilled = { ...clear, next: null, done: dayDone(roundsDone(day(0, 20)), [lessonToday, barry]) };
  assert.deepEqual(drilled.done.map((t) => t.isExtra), [false, false, true]);
  assert.deepEqual(dayProgress(drilled), { ticked: 2, total: 2, isClear: true });
  // A quiz in another course makes its Drill the course's next: not the day's lesson.
  const caroDrill = { ...drill, courseId: 'carokann', courseName: 'Caro-Kann Defence', isLearnedToday: false, href: '/openings/carokann/advance/drill' };
  const switched = { ...clear, next: caroDrill };
  assert.deepEqual(dayProgress(switched), { ticked: 2, total: 2, isClear: true });
  assert.deepEqual(later(switched), { next: caroDrill, why: 'done' });

  // A backlog day done, then "Learn anyway" and its Drill: an extra, the total as it was.
  const morningNext = { ...vienna(5), step: 'learn' as const };
  const backlogDone = viennaDay(answers(40), morningNext);
  assert.deepEqual(dayProgress(backlogDone), { ticked: 2, total: 2, isClear: true });
  assert.deepEqual(dayProgress(viennaDay(answers(40), vienna(5, true), [], 0, morningNext)), { ticked: 2, total: 2, isClear: true }, 'mid-lesson');
  const anyway = viennaDay(answers(40), { ...vienna(6), step: 'learn' }, [viennaLesson(5, MORNING + 9_000_000, false)], 9, morningNext);
  assert.deepEqual(items(anyway), ['✓ Recall 20 moves', '✓ A second round of 20 moves', '✓ Vienna chapter 5']);
  assert.deepEqual(anyway.done.map((t) => t.isExtra), [false, false, true]);
  assert.deepEqual(dayProgress(anyway), { ticked: 2, total: 2, isClear: true });
  assert.equal(backlogNote(anyway), null, 'the note goes once the rounds are done');
});

test('the quests count what the plan ticked: its rounds, its lesson, the plan as a whole', () => {
  const ticked = (d: Day, lessons: Tick[] = []) => dayCounts(input(d, lesson, dayDone(roundsDone(d), lessons)));
  assert.equal(ticked(day(29, 1)).recallRounds, 0, 'one Recall answer is not the round');
  assert.equal(ticked(day(10, 20)).recallRounds, 1);
  assert.equal(ticked(day(5, 60, 20, 9)).recallRounds, 2, 'a backlog’s two rounds, not the extra one');
  assert.equal(ticked(day(0, 20), [lessonToday]).lessons, 1);
  assert.equal(ticked(day(0, 20), [{ ...lessonToday, isExtra: true }]).lessons, 0, 'an extra lesson is not the day’s');
  assert.equal(ticked(day(25)).planDone, 0);
  assert.equal(ticked(day(0, 20), [lessonToday]).planDone, 1);
  assert.equal(dayCounts(input(day(0), null)).planDone, 0, 'an empty day doesn’t count as a plan done');
});

test('the headline says what today is', () => {
  assert.equal(headline(input(day(12), drill)), 'Finish your London System drill, then twelve moves to recall.');
  assert.equal(headline(input(day(1))), 'One move to recall, then a new London System chapter.');
  assert.equal(headline(input(day(97))), '20 moves to recall, then a second round.');
  assert.equal(headline(input(day(77, 20))), 'One more Recall round before anything new.');
  assert.equal(headline(input(day(45, 0, null), null)), '45 moves to recall.');
  assert.equal(headline(input(day(30, 20), { ...drill, step: 'quiz' })), 'Up next: your London System quiz.');
  assert.equal(headline(input(day(30, 20))), 'Up next: a new London System chapter.');
  assert.equal(headline(input(day(0, 20), null)), 'Done for today.');
  assert.equal(headline(input(day(0), null)), 'Every chapter is done and nothing is due.');
});

test('time estimates: twelve seconds a Recall move, a lesson walks the line then drills it', () => {
  assert.equal(recallMinutes(20), 4);
  assert.equal(recallMinutes(1), 1);
  assert.equal(stepMinutes('learn', { plies: 20, yourMoves: 10 }), 3);
  assert.equal(stepMinutes('drill', { plies: 20, yourMoves: 10 }), 1);
  // Two lines of ten moves and two quizzes of five positions: 120 + 120 seconds.
  assert.equal(checkpointMinutes({ lines: [{ yourMoves: 10 }, { yourMoves: 10 }], quizzes: [1, 2] }), 4);
});

test('a course name reads inside a sentence', () => {
  assert.equal(shortName('London: the Poisoned b2-Pawn'), 'Poisoned b2-Pawn');
  assert.equal(shortName('The Elephant Trap'), 'Elephant Trap');
  assert.equal(shortName('Caro-Kann Defence'), 'Caro-Kann Defence');
  assert.equal(countWord(12), 'Twelve');
  assert.equal(countWord(13), '13');
});

test('club coverage adds up what the learner has learned', () => {
  const { studied, available } = clubShare({ a: 20, b: 5.5, c: 0.5 }, ['a', 'c', 'unknown']);
  assert.equal(studied, 20.5);
  assert.equal(available, 26);
});

test('the cover piece is the one the hero move moves', () => {
  assert.equal(movedPiece('Bf4'), 'B');
  assert.equal(movedPiece('O-O-O'), 'K');
  assert.equal(movedPiece('exd5'), 'P');
  assert.equal(movedPiece(''), 'P');
});

test('club percentages: nothing studied is 0, a sliver is under 0.1, small shares keep a decimal', () => {
  assert.equal(clubPercent(0), '0');
  assert.equal(clubPercent(0.04), 'under 0.1');
  assert.equal(clubPercent(4.25), '4.3');
  assert.equal(clubPercent(88.2), '88');
});
