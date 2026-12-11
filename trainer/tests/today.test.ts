import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  afterLesson,
  afterRound,
  anotherRound,
  backlogNote,
  checkpointMinutes,
  clubPercent,
  clubShare,
  countWord,
  headline,
  later,
  liveNext,
  movedPiece,
  planAction,
  recallMinutes,
  roundChoice,
  roundLimit,
  roundNow,
  shortName,
  stepMinutes,
  todayNextHref,
  todayPlan,
  todayRound,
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
  href: '/openings/london/ne5-attack/drill',
  label: 'Continue the lesson',
  minutes: 2,
};
const lesson = { ...drill, chapter: 3, chapterName: 'The Jobava', step: 'learn' as const, href: '/openings/london/jobava/learn', label: 'Start the lesson', minutes: 3 };
const checkpoint = {
  ...drill,
  kind: 'checkpoint' as const,
  chapterName: 'Foundation checkpoint',
  step: 'recall' as const,
  href: '/openings/london/checkpoint/foundation',
  label: 'Take the checkpoint',
  minutes: 4,
};
const day = (due: number, answered = 0, size: number | null = 20): RecallDay => ({ due, answered, size });
const input = (d: RecallDay, next: TodayInput['next'] = lesson, hasFinished = false): TodayInput => ({
  round: todayRound(d),
  dueCourses: ['London System', 'Scandinavian Defence', 'Sicilian Defence'],
  next,
  hasFinished,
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
  assert.equal(backlogNote(input(day(97))), '97 moves are due. New chapters add more, so Recall comes first today.');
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
  assert.equal(backlogNote(input(day(97), checkpoint)), '97 moves are due. New chapters add more, so Recall comes first today.', 'the second round still says why');
});

test('a lesson half done comes before the Recall round', () => {
  const plan = todayPlan(input(day(25), drill));
  assert.deepEqual(plan.map((p) => p.kind), ['drill', 'round']);
  assert.equal(headline(input(day(25), drill)), 'Finish your London System drill, then 20 moves to recall.');
  assert.equal(headline(input(day(0), drill)), 'Finish your London System drill.');
});

test('the day ends: once a lesson or checkpoint is finished and the round is done, nothing new is planned', () => {
  // The lesson is done, the round isn't: the round is what is left.
  assert.deepEqual(todayPlan(input(day(25), lesson, true)).map((p) => p.kind), ['round']);
  assert.equal(headline(input(day(25), lesson, true)), '20 moves to recall.');
  // Both done: done for today, and the next lesson waits as a quiet way to keep going.
  const done = input(day(5, 20), lesson, true);
  assert.deepEqual(todayPlan(done), []);
  assert.equal(headline(done), 'Done for today.');
  assert.deepEqual(later(done), { next: lesson, why: 'done' });
  assert.equal(headline(input(day(0), lesson, true)), 'Done for today.', 'nothing due either');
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
