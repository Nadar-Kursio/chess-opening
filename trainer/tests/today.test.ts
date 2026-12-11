import assert from 'node:assert/strict';
import { test } from 'node:test';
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
  dayDone,
  dayProgress,
  dayStatus,
  headline,
  later,
  liveNext,
  movedPiece,
  pathDone,
  planAction,
  recallMinutes,
  roundChoice,
  roundLimit,
  roundNow,
  roundsDone,
  shortName,
  stepMinutes,
  todayNextHref,
  todayPlan,
  todayRound,
  type Done,
  type RecallDay,
  type TodayInput,
} from '../src/lib/today.ts';

const drill = {
  courseId: 'london',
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
const lesson = { ...drill, chapter: 3, chapterName: 'The Jobava', step: 'learn' as const, isLearnedToday: false, href: '/openings/london/jobava/learn', label: 'Start the lesson', minutes: 3 };
const checkpoint = {
  ...drill,
  kind: 'checkpoint' as const,
  chapterName: 'Foundation checkpoint',
  step: 'recall' as const,
  isLearnedToday: false,
  href: '/openings/london/checkpoint/foundation',
  label: 'Take the checkpoint',
  minutes: 4,
};
const day = (due: number, answered = 0, size: number | null = 20, graded = 0): RecallDay => ({ due, answered, graded, size });
const lessonToday = pathDone('London System', { kind: 'lesson', name: 'The Jobava', chapter: 2, at: new Date('2026-12-11T09:00:00Z') });
const input = (d: RecallDay, next: TodayInput['next'] = lesson, done: Done[] = []): TodayInput => ({
  round: todayRound(d),
  dueCourses: ['London System', 'Scandinavian Defence', 'Sicilian Defence'],
  next,
  done,
});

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
  // A lesson half done comes first, backlog or not: its Drill adds no moves, and the line is fresh.
  assert.deepEqual(
    todayPlan(input(day(97), drill)).map((p) => p.kind),
    ['drill', 'round', 'round'],
  );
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

test('a lesson’s end hands on to today’s Recall, else Done for today, with the path beside it', () => {
  const path = { href: '/openings/london/jobava/learn', label: 'Next: chapter 3, The Jobava' };
  const live = { href: '/today/next?after=lesson', reload: true };
  assert.deepEqual(afterLesson(input(day(25)), path), { ...live, label: 'Recall 20 moves', also: path });
  assert.deepEqual(afterLesson(input(day(5, 20)), path), { href: '/', label: 'Done for today', also: path });
  assert.deepEqual(afterLesson(input(day(57, 20)), path), { ...live, label: 'A second round of 20 moves', also: path }, 'a backlog’s second round');
  assert.deepEqual(afterLesson(input(day(0)), null), { href: '/', label: 'Done for today' }, 'nothing more on the course today');
});

test('the button an end screen shows lands on the plan as it is when tapped', () => {
  // A lesson just finished, its save perhaps not landed: never the lesson again, the round if any is left.
  assert.equal(liveNext(input(day(25), drill), 'lesson'), '/recall/session');
  assert.equal(liveNext(input(day(5, 20), drill), 'lesson'), '/', 'the round done too: Home');
  // A round just finished: the lesson, or Home.
  assert.equal(liveNext(input(day(25)), 'round'), '/openings/london/jobava/learn');
  assert.equal(liveNext(input(day(25), null), 'round'), '/');
  assert.equal(liveNext(input(day(25)), null), '/recall/session');
  assert.equal(todayNextHref('lesson'), '/today/next?after=lesson');
});

const MORNING = Date.parse('2026-12-11T08:00:00Z');
/** `n` Recall answers ten seconds apart from `from`. */
const answers = (n: number, from = MORNING) => Array.from({ length: n }, (_, i) => from + i * 10_000);
const vienna = (chapter: number, isLearnedToday = false) => ({
  courseId: 'vienna',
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
const viennaLesson = (chapter: number, at: number) => pathDone('Vienna Game', { kind: 'lesson', name: `Vienna chapter ${chapter}`, chapter, at: new Date(at) });
/** The learner's day as daily.ts reads it: 65 due this morning, a round of 20, and what they have done since. A Drill grades its due moves (`graded`). */
const viennaDay = (answeredAt: number[], next: TodayInput['next'], lessons: Done[] = [], graded = lessons.length ? 9 : 0): TodayInput => {
  const d = day(65 - answeredAt.length - graded, answeredAt.length, 20, graded);
  return { round: todayRound(d), dueCourses: ['Vienna Game'], next, done: [...roundsDone(d, answeredAt), ...lessons].sort((a, b) => a.at - b.at) };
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
  assert.equal(liveNext(afterDrill, 'lesson'), '/recall/session');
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

test('a Learn finished today puts its Drill first, even under a backlog; an earlier day’s Drill waits for the rounds', () => {
  const fresh = viennaDay([], vienna(1, true));
  assert.deepEqual(items(fresh), ['Vienna chapter 1', 'Recall 20 moves', 'A second round of 20 moves']);
  assert.equal(backlogNote(fresh), '65 moves are due, so Recall comes before anything new today.', 'a half-done lesson is not new');
  assert.equal(headline(fresh), 'Finish your Vienna Game drill, then 20 moves to recall.');
  assert.equal(liveNext(fresh, null), '/openings/vienna/ch1/drill');
  assert.deepEqual(todayPlan(input(day(97), { ...drill, isLearnedToday: false })).map((p) => p.kind), ['round', 'round', 'drill']);
  // After the day's lesson, a lesson stopped mid-way today still comes first: the learner chose to keep going.
  assert.deepEqual(todayPlan(input(day(25), drill, [lessonToday])).map((p) => p.kind), ['drill', 'round']);
  assert.deepEqual(todayPlan(input(day(25), { ...drill, isLearnedToday: false }, [lessonToday])).map((p) => p.kind), ['round']);
});

test('no backlog and nothing done: the round, then the lesson, nothing ticked', () => {
  const fresh = input(day(25));
  assert.deepEqual(fresh.done, []);
  assert.deepEqual(todayPlan(fresh).map((p) => p.kind), ['round', 'learn']);
  assert.equal(backlogNote(fresh), null);
});

test('rounds played today: each full round, a short last one only when it emptied what was due', () => {
  assert.deepEqual(roundsDone(day(30, 12), answers(12)), [], 'a round cut short is not done');
  assert.deepEqual(
    roundsDone(day(10, 40), answers(40)).map((r) => r.title),
    ['Recall 20 moves', 'Another round of 20'],
    'no backlog: the second is an extra round',
  );
  assert.deepEqual(roundsDone(day(0, 7), answers(7)).map((r) => r.title), ['Recall 7 moves'], 'all that was due');
  assert.deepEqual(roundsDone(day(0, 27), answers(27)).map((r) => r.title), ['Recall 20 moves', 'Another round of 7']);
  assert.equal(roundsDone(day(30, 20), answers(20))[0].at, answers(20)[19], 'done at its last answer');
  assert.deepEqual(roundsDone(day(0, 30, null), answers(30)).map((r) => r.title), ['Recall 30 moves']);
  assert.deepEqual(roundsDone(day(4, 30, null), answers(30)), [], 'a round of everything with more due is not done');
  assert.deepEqual(pathDone('Vienna Game', { kind: 'checkpoint', name: 'Foundation checkpoint', at: new Date(MORNING) }), {
    kind: 'checkpoint',
    title: 'Foundation checkpoint',
    sub: 'Passed · Vienna Game',
    at: MORNING,
    isExtra: false,
  });
  assert.deepEqual(roundsDone(day(10, 40), answers(40)).map((r) => r.isExtra), [false, true]);
  assert.deepEqual(roundsDone(day(57, 40), answers(40)).map((r) => r.isExtra), [false, false], 'a backlog’s second round is in the plan');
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
    done: dayDone(roundsDone(d, answers(60)), [viennaLesson(2, MORNING + 9_500_000), viennaLesson(1, MORNING + 9_000_000)]),
  };
  assert.deepEqual(keen.done.filter((x) => x.isExtra).map((x) => x.title), ['Another round of 20', 'Vienna chapter 2']);
  assert.deepEqual(dayProgress(keen), { ticked: 3, total: 3, isClear: true });

  assert.equal(dayStatus(dayProgress(input(day(0), null))), null, 'nothing to do and nothing done: no ring');
});

test('the board picture names the plan’s next item, and once the day is clear, tomorrow’s', () => {
  assert.deepEqual(boardCaption(input(day(25))), { lead: 'Next: Recall 20 moves', isTomorrow: false });
  assert.deepEqual(boardCaption(input(day(0, 20))), { lead: 'Next: The Jobava', isTomorrow: false });
  const clear = viennaDay(answers(40), vienna(2), [viennaLesson(1, MORNING + 9_000_000)]);
  assert.deepEqual(boardCaption(clear), { lead: 'Up next tomorrow: Vienna Game, chapter 2 · Drill', isTomorrow: true });
  assert.equal(boardCaption(input(day(0), null)), null);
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
