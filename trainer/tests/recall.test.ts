import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { Rating } from 'ts-fsrs';
import { alternativesAt, chapterNumber, lineBySlug, lineSide, positionKey, toMove, turnOf } from '../src/lib/course.ts';
import { MASTERED_DAYS, daysUntil, newCard, ratingFor, review, strengthOf, SLOW_MS } from '../src/lib/memory.ts';
import { buildRuns, byLearned, chapterDue, courseCards, isCard, judgeTry, learnHref, lineCards, retryRun, ROUND_SIZE, treeFor, TRIES, yourAlternatives, type Due } from '../src/lib/recall.ts';
import { roundCards, type DeckCard } from '../src/lib/round.ts';
import { withWrongMoves } from '../src/lib/recallMoves.ts';
import type { Opening, Ply } from '../src/lib/types.ts';

const ROOT = process.env.CONTENT_DIR ?? path.join(import.meta.dirname, '..', 'content');
const openings = new Map<string, Opening>(
  readdirSync(path.join(ROOT, 'openings')).map((f) => {
    const op = JSON.parse(readFileSync(path.join(ROOT, 'openings', f), 'utf8')) as Opening;
    return [op.id, op];
  }),
);
const opening = (id: string) => openings.get(id)!;

const isLegal = (p: Ply, uci: string) => {
  const i = p.legal?.indexOf(uci) ?? -1;
  return i >= 0 && i % 4 === 0;
};

test('Learn introduces every position in the line where the learner moves', () => {
  for (const op of openings.values()) {
    for (const line of op.lines) {
      const keys = lineCards(op, line.slug);
      const you = turnOf(lineSide(op, line));
      assert.ok(keys.length > 0, `${op.id}/${line.slug} adds no cards`);
      for (const key of keys) {
        assert.equal(key.at(-1), you, `${op.id}/${line.slug}: a card where the opponent moves`);
        assert.ok(isCard(op, key));
      }
    }
    assert.ok(courseCards(op).size > 0);
  }
});

test('every run replays a real path and asks legal moves from the learner’s chair', () => {
  for (const op of openings.values()) {
    const due: Due[] = [...courseCards(op)].map((key) => ({ openingId: op.id, key }));
    const runs = buildRuns(due, opening, Infinity);
    const asked = runs.flatMap((r) => r.asks.map((a) => a.key));
    assert.equal(new Set(asked).size, asked.length, `${op.id}: a card asked twice`);
    assert.equal(asked.length, due.length, `${op.id}: cards left out`);
    for (const run of runs) {
      for (let i = 1; i < run.plies.length; i++) {
        const before = run.plies[i - 1];
        const move = run.plies[i];
        assert.ok(isLegal(before, move.from! + move.to!), `${op.id}: ${move.num} doesn't follow`);
      }
      for (const ask of run.asks) {
        const at = run.plies[ask.at];
        assert.equal(positionKey(at), ask.key, `${op.id}: ask is off its position`);
        assert.equal(toMove(at), run.side);
        assert.ok(ask.accept.length > 0);
        for (const uci of ask.accept) assert.ok(isLegal(at, uci), `${op.id}: ${uci} illegal at ${at.num}`);
        const answer = run.plies[ask.at + 1];
        assert.ok(ask.accept.includes(answer.from! + answer.to!), `${op.id}: the shown answer isn't accepted`);
      }
      assert.ok(run.start <= run.asks[0].at);
    }
  }
});

test('a round stops at its size, and due cards on one line share a run', () => {
  const op = opening('london');
  const line = op.lines[0];
  const keys = lineCards(op, line.slug);
  const runs = buildRuns(keys.map((key) => ({ openingId: op.id, key })), opening);
  assert.equal(runs.length, 1, 'one line, one replay');
  assert.equal(runs[0].asks.length, Math.min(keys.length, ROUND_SIZE));

  const many = [...openings.values()].flatMap((o) => [...courseCards(o)].map((key) => ({ openingId: o.id, key })));
  const round = buildRuns(many, opening);
  const total = round.reduce((n, r) => n + r.asks.length, 0);
  assert.ok(total <= ROUND_SIZE && total > 0);
});

test('a chapter round takes only the due cards that chapter put in the deck', () => {
  const op = opening('london');
  const [first, second] = op.lines;
  const mine = lineCards(op, second.slug);
  // Due from the whole course, plus the same positions in another course: only this course's count.
  const due = [...courseCards(op)].map((key) => ({ openingId: op.id, key }));
  const elsewhere = mine.map((key) => ({ openingId: 'elsewhere', key }));
  assert.deepEqual(new Set(chapterDue([...elsewhere, ...due], op, second.slug).map((d) => d.key)), new Set(mine));
  assert.ok(chapterDue(due, op, second.slug).every((d) => d.openingId === op.id));
  // Only some of the chapter due: those, and nothing from the chapter before it.
  const some = lineCards(op, first.slug).filter((key) => !mine.includes(key)).map((key) => ({ openingId: op.id, key }));
  const one = { openingId: op.id, key: mine.at(-1)! };
  assert.deepEqual(chapterDue([...some, one], op, second.slug), [one]);
  assert.deepEqual(chapterDue(due, op, 'no-such-chapter'), []);
});

test('a chapter round asks every due move of the chapter, named by it, in its own line', () => {
  for (const op of openings.values()) {
    const due = [...courseCards(op)].map((key) => ({ openingId: op.id, key }));
    op.lines.forEach((line, index) => {
      const mine = lineCards(op, line.slug);
      // Every move due, and only the moves it shares with other chapters, which name it least often.
      const shared = mine.filter((key) => op.lines.some((l) => l !== line && lineCards(op, l.slug).includes(key)));
      for (const keys of [mine, shared]) {
        const runs = buildRuns(chapterDue(due.filter((d) => keys.includes(d.key)), op, line.slug), opening, Infinity, line.slug);
        const asks = runs.flatMap((r) => r.asks);
        assert.deepEqual(new Set(asks.map((a) => a.key)), new Set(keys), `${op.id}/${line.slug}: not every due move asked`);
        for (const a of asks) assert.equal(a.where?.chapter, chapterNumber(op, index), `${op.id}/${line.slug}: a move named by another chapter`);
        // The round goes on with the chapter's move from each question, not the course's commonest.
        const next = new Map(line.plies.slice(0, -1).map((p, i) => [positionKey(p), positionKey(line.plies[i + 1])]));
        for (const run of runs) {
          for (const a of run.asks) assert.equal(positionKey(run.plies[a.at + 1]), next.get(a.key), `${op.id}/${line.slug}: the answer leaves the chapter`);
        }
      }
    });
  }
});

test('a retry replays the line from its first move up to the missed one, and grades nothing', () => {
  for (const op of openings.values()) {
    const due = [...courseCards(op)].map((key) => ({ openingId: op.id, key }));
    for (const run of buildRuns(due, opening, Infinity)) {
      for (const missed of run.asks) {
        const again = retryRun(run, [missed]);
        const label = `${op.id} ${run.plies[missed.at + 1].num}`;
        assert.equal(again.start, 0, `${label}: the replay doesn't start from the starting position`);
        assert.equal(again.isReplay, true);
        for (const hit of [true, false]) assert.equal(judgeTry(0, hit, !!again.isReplay).grade, null, 'a replay grades nothing');
        assert.equal(run.isReplay, undefined);
        assert.equal(again.plies.length, missed.at + 2, `${label}: the replay goes on past the missed move`);
        assert.deepEqual(again.plies, run.plies.slice(0, missed.at + 2));
        const yours = again.plies.slice(0, -1).flatMap((p, i) => (toMove(p) === run.side ? [i] : []));
        assert.deepEqual(again.asks.map((a) => a.at), yours, `${label}: a move of the learner's not asked`);
        assert.equal(again.asks.at(-1), missed);
        assert.equal(again.asks.filter((a) => a === missed).length, 1);
        assert.equal(missed.isOnTheWay, undefined);
        for (const a of again.asks.slice(0, -1)) {
          assert.equal(a.isOnTheWay, true);
          assert.notEqual(a.key, missed.key);
          assert.equal(a.key, positionKey(again.plies[a.at]));
          const answer = again.plies[a.at + 1];
          assert.ok(a.accept.includes(answer.from! + answer.to!), `${label}: the line's own move isn't taken at ${answer.num}`);
          for (const uci of a.accept) assert.ok(isLegal(again.plies[a.at], uci), `${label}: ${uci} illegal`);
          assert.ok(a.also.every((o) => a.accept.includes(o.move) && o.move !== answer.from! + answer.to!));
          assert.deepEqual(a.alternatives, []);
          assert.equal(a.where, missed.where, 'the replay is named by the missed move throughout');
          assert.equal(a.variation, missed.variation);
        }
      }
    }
  }
});

test('a replay takes every taught move on the way, and goes on with its own line', () => {
  // 3...Bf5 and 3...c5 are both taught at 3.e5: a replay of the 3...c5 chapter past it takes 3...Bf5 too.
  const op = opening('carokann');
  const slug = 'botvinnik-carls-c3';
  const key = positionKey(lineBySlug(op, 'advance-quiet')!.plies[5]);
  const [run] = buildRuns(lineCards(op, slug).map((k) => ({ openingId: op.id, key: k })), opening, Infinity, slug);
  const again = retryRun(run, [run.asks.at(-1)!]);
  const onTheWay = again.asks.find((a) => a.key === key)!;
  assert.ok(onTheWay && onTheWay !== again.asks.at(-1), 'the replay passes 3.e5 on the way');
  assert.equal(again.plies[onTheWay.at + 1].num, '3...c5');
  assert.ok(onTheWay.accept.includes('c8f5'));
  assert.deepEqual(onTheWay.also, [{ move: 'c8f5', num: '3...Bf5' }]);
});

test('a run that misses several moves gets one replay, to the deepest, asking each of them again', () => {
  const op = opening('carokann');
  const slug = 'botvinnik-carls-c3';
  const [run] = buildRuns(lineCards(op, slug).map((key) => ({ openingId: op.id, key })), opening, Infinity, slug);
  assert.ok(run.asks.length >= 5);
  const [first, , third, , fifth] = run.asks;
  const again = retryRun(run, [third, first, fifth]);
  assert.equal(again.start, 0);
  assert.equal(again.plies.length, fifth.at + 2, 'the replay stops at the deepest miss');
  assert.deepEqual(again.asks.filter((a) => !a.isOnTheWay), [first, third, fifth], 'each miss is a question again, in the order of the line');
  assert.equal(new Set(again.asks.map((a) => a.at)).size, again.asks.length, 'no move asked twice');
  for (const a of again.asks.filter((x) => x.isOnTheWay)) {
    const next = [first, third, fifth].find((m) => m.at > a.at)!;
    assert.equal(a.where, next.where, 'a move on the way is named by the next miss it leads to');
    assert.equal(a.variation, next.variation);
  }
  const twice = retryRun(again, [first, third]);
  assert.equal(twice.plies.length, third.at + 2, 'missed again, the replay goes to the deeper of those');
  assert.deepEqual(twice.asks.filter((a) => !a.isOnTheWay), [first, third]);
  assert.equal(twice.isReplay, true);
});

test('grades come from the board: a miss is Again, a slow find is Hard', () => {
  assert.equal(ratingFor(false), Rating.Again);
  assert.equal(ratingFor(true, 2_000), Rating.Good);
  assert.equal(ratingFor(true, SLOW_MS + 1), Rating.Hard);
});

test('right answers stretch the gap; a miss brings the card back tomorrow', () => {
  let now = new Date('2026-10-01T09:00:00Z');
  let card = newCard(now);
  assert.equal(strengthOf(card), 'new');
  const gaps: number[] = [];
  for (let i = 0; i < 4; i++) {
    card = review(card, now, Rating.Good);
    gaps.push(daysUntil(card, now));
    now = card.due;
  }
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] > gaps[i - 1], `gaps should grow: ${gaps}`);
  assert.ok(card.stability >= MASTERED_DAYS, 'four clean recalls reach long-term memory');
  assert.equal(strengthOf(card), 'mastered');

  const lapsed = review(card, now, Rating.Again);
  assert.equal(daysUntil(lapsed, now), 1);
  assert.equal(lapsed.lapses, 1);
});

test('only the first try grades a card, and a second miss shows the move', () => {
  assert.deepEqual(judgeTry(0, true, false), { grade: true, reveal: false });
  assert.deepEqual(judgeTry(0, false, false), { grade: false, reveal: false });
  // Found on the second try: practice, not evidence.
  assert.deepEqual(judgeTry(1, true, false), { grade: null, reveal: false });
  assert.deepEqual(judgeTry(TRIES - 1, false, false), { grade: null, reveal: true });
  // A retry later in the round never grades.
  assert.deepEqual(judgeTry(0, true, true), { grade: null, reveal: false });
  assert.deepEqual(judgeTry(0, false, true), { grade: null, reveal: false });

  // A miss then a find schedules the card as the miss alone would: back tomorrow.
  const now = new Date('2026-10-01T09:00:00Z');
  let card = newCard(now);
  for (const [misses, hit] of [[0, false], [1, true]] as const) {
    const { grade } = judgeTry(misses, hit, false);
    if (grade !== null) card = review(card, now, ratingFor(grade));
  }
  assert.equal(card.reps, 1);
  assert.equal(daysUntil(card, now), 1);
});

test('every card names its chapter, and Rewind opens that chapter just before the move', () => {
  for (const op of openings.values()) {
    const runs = buildRuns([...courseCards(op)].map((key) => ({ openingId: op.id, key })), opening, Infinity);
    for (const run of runs) {
      for (const ask of run.asks) {
        const where = ask.where;
        assert.ok(where, `${op.id}: ${ask.key} has no chapter`);
        const line = lineBySlug(op, where.slug)!;
        assert.ok(line, `${op.id}: ${where.slug} is not a lesson`);
        assert.ok(where.ply >= (line.start ?? 0) && where.ply < line.plies.length - 1, `${op.id}/${where.slug}: ply ${where.ply} is off the lesson`);
        // Learn reaches the card one ply after opening (on it, for a first move), or opens where the
        // opponent's deviation to it leaves the line.
        const own = positionKey(line.plies[where.ply + 1]) === ask.key || (where.ply === 0 && positionKey(line.plies[0]) === ask.key);
        const deviation = alternativesAt(op, line, where.ply).some((b) => b.plies.some((q) => positionKey(q) === ask.key));
        assert.ok(own || deviation, `${op.id}/${where.slug}: Learn opens away from the move`);
        assert.equal(where.chapter, op.lines.includes(line) ? chapterNumber(op, op.lines.indexOf(line)) : null);
        assert.equal(learnHref(op.id, where), `/openings/${op.id}/${where.slug}/learn?ply=${where.ply}`);
      }
    }
  }
});

test('a run names a shared position by the chapter it replays', () => {
  const op = opening('london');
  const deep = op.lines.find((l) => l.slug !== op.lines[0].slug && l.plies[1].san === op.lines[0].plies[1].san)!;
  const [run] = buildRuns(lineCards(op, deep.slug).map((key) => ({ openingId: op.id, key })), opening, Infinity);
  assert.ok(run.asks.every((a) => a.where?.slug === deep.slug), 'the first move is named by the chapter being replayed');
});

test('a card is named by a chapter the learner has learned, else by the closest one, with no way in', () => {
  const op = opening('london');
  const [first, second] = op.lines;
  const shared = lineCards(op, second.slug).filter((key) => lineCards(op, first.slug).includes(key));
  assert.ok(shared.length, 'the London chapters share their first moves');
  const runs = buildRuns(shared.map((key) => ({ openingId: op.id, key })), opening, Infinity);
  const onlySecond = byLearned(runs, opening, (id, slug) => id === op.id && slug === second.slug);
  assert.ok(onlySecond.flatMap((r) => r.asks).every((a) => a.where?.slug === second.slug && a.isLearned));
  const none = byLearned(runs, opening, () => false).flatMap((r) => r.asks);
  assert.ok(none.every((a) => a.where && !a.isLearned), 'named, but no Rewind into an unlearned chapter');
  assert.deepEqual(
    none.map((a) => a.where?.slug),
    runs.flatMap((r) => r.asks).map((a) => a.where?.slug),
  );
});

/** The London with its generated sidelines, as the server reads it. */
const london: Opening = {
  ...opening('london'),
  sidelines: JSON.parse(readFileSync(path.join(ROOT, 'coaching', 'london.json'), 'utf8')).sidelines,
};
const withSidelines = (id: string) => (id === london.id ? london : opening(id));

/** The London sideline position a learner meets after 1.d4 c5 2.d5 Nf6, and the one after 1.d4 c5. */
function benoni() {
  const op = london;
  const sideline = op.sidelines!.items.find((s) => s.line && s.line.plies.slice(1, 5).map((p) => p.san).join(' ') === 'd4 c5 d5 Nf6')!;
  assert.ok(sideline, 'the London has a sideline through 1.d4 c5 2.d5 Nf6');
  const plies = sideline.line!.plies;
  return { op, sideline, nf6: positionKey(plies[4]), c5: positionKey(plies[2]) };
}

test('a card names its variation from the position, before the move it asks', () => {
  const { op, nf6, c5 } = benoni();
  const [run] = buildRuns([c5, nf6].map((key) => ({ openingId: op.id, key })), withSidelines, Infinity);
  assert.deepEqual(
    run.asks.map((a) => a.variation),
    [
      { eco: 'A43', name: 'Benoni Defence: Old Benoni' },
      { eco: 'A43', name: 'Benoni Defence: Benoni-Indian Defence' },
    ],
  );
  for (const o of openings.values()) {
    const runs = buildRuns([...courseCards(o)].map((key) => ({ openingId: o.id, key })), opening, Infinity);
    for (const ask of runs.flatMap((r) => r.asks)) {
      // The plies start at the starting position, which no opening names.
      if (ask.at === 0) assert.equal(ask.variation, null);
      else assert.ok(ask.variation, `${o.id}: ${ask.key} has no variation`);
    }
  }
});

test('a sideline card the learner never learned still names its lesson', () => {
  // Learned when 1...c5 went 2.d5 Nf6; regenerated, 2...Nf6 belongs to a sideline of its own.
  const { op, sideline, nf6, c5 } = benoni();
  const learnedOne = op.sidelines!.items.find((s) => s.line?.start === 1 && positionKey(s.line.plies[2]) === c5)!;
  assert.ok(learnedOne, 'a sideline leaves at 1...c5');
  const runs = buildRuns([c5, nf6].map((key) => ({ openingId: op.id, key })), withSidelines, Infinity);
  const [run] = byLearned(runs, withSidelines, (id, slug) => id === op.id && slug === learnedOne.slug);
  const [atC5, atNf6] = run.asks;
  assert.equal(atC5.where?.slug, learnedOne.slug);
  assert.equal(atC5.isLearned, true);
  assert.equal(atNf6.where?.slug, sideline.slug);
  assert.equal(atNf6.where?.name, sideline.line!.name);
  assert.equal(atNf6.where?.chapter, null);
  assert.equal(atNf6.isLearned, false, 'no Rewind into the sideline they have not learned');
  assert.equal(retryRun(run, [atNf6]).asks[0].where?.slug, sideline.slug, 'the retry names the same lesson');
});

test('a wrong answer has its board, and only the asked positions carry verdicts', () => {
  for (const op of openings.values()) {
    // The board after each authored alternative is shipped by the build: the replay must agree.
    const shipped = new Map<string, string>();
    for (const line of op.lines) {
      line.plies.forEach((p, i) => {
        for (const b of alternativesAt(op, line, i)) if (b.plies[0].from) shipped.set(positionKey(p) + b.plies[0].from + b.plies[0].to, b.plies[0].fen);
      });
    }
    const due = [...courseCards(op)].map((key) => ({ openingId: op.id, key }));
    const runs = withWrongMoves(buildRuns(due, opening, Infinity), opening);
    let checked = 0;
    for (const run of runs) {
      const asked = new Set(run.asks.map((a) => a.at));
      run.plies.forEach((p, i) => assert.ok(asked.has(i) || !p.verdicts, `${op.id}: verdicts left on ${p.num}`));
      for (const ask of run.asks) {
        const at = run.plies[ask.at];
        assert.ok(ask.wrong, `${op.id}: no wrong moves at ${at.num}`);
        const legal = new Set(at.legal!.match(/.{4}/g));
        for (const uci of ask.accept) legal.delete(uci);
        assert.deepEqual(new Set(Object.keys(ask.wrong)), legal, `${op.id}: wrong moves at ${ask.key} aren't the other legal moves`);
        for (const [uci, w] of Object.entries(ask.wrong)) {
          assert.match(w.fen, /^[.pnbrqkPNBRQK]{64}$/);
          const fen = shipped.get(ask.key + uci);
          if (fen) {
            assert.equal(w.fen, fen, `${op.id}: ${w.san} lands somewhere else than the course has it`);
            assert.ok(w.ev !== undefined, `${op.id}: ${w.san} is shipped with a score the replay lost`);
            checked++;
          }
        }
      }
    }
    if (op.id === 'london') assert.ok(checked > 0, 'the London has alternatives to check against');
  }
});

test('a card takes every move the course teaches there, and none of them is an alternative it chose against', () => {
  for (const op of openings.values()) {
    const runs = buildRuns([...courseCards(op)].map((key) => ({ openingId: op.id, key })), opening, Infinity);
    for (const run of runs) {
      const side = run.side === 'w' ? 'white' : 'black';
      const tree = treeFor(op, side);
      for (const ask of run.asks) {
        const taught = tree.nodes[ask.key].moves.map((e) => e.from + e.to);
        assert.deepEqual(new Set(ask.accept), new Set(taught), `${op.id}: ${ask.key} refuses a taught move`);
        const shown = run.plies[ask.at + 1];
        assert.deepEqual(
          ask.also.map((a) => a.move).sort(),
          taught.filter((m) => m !== shown.from! + shown.to!).sort(),
          `${op.id}: ${ask.key} names the wrong other moves`,
        );
        for (const alt of yourAlternatives(op, side, ask.key)) {
          assert.ok(!taught.includes(alt.from + alt.to), `${op.id}: ${alt.san} is taught and also chosen against`);
        }
      }
    }
  }
});

test('3...Bf5 and 3...c5 are both right at 3.e5 in the Caro-Kann, whichever chapter the run replays', () => {
  const op = opening('carokann');
  const advance = lineBySlug(op, 'advance-quiet')!;
  const key = positionKey(advance.plies[5]);
  for (const [slug, other] of [['advance-quiet', '3...c5'], ['botvinnik-carls-c3', '3...Bf5']]) {
    const runs = buildRuns(lineCards(op, slug).map((k) => ({ openingId: op.id, key: k })), opening, Infinity);
    const ask = runs.flatMap((r) => r.asks).find((a) => a.key === key)!;
    assert.ok(ask, `${slug} asks the move after 3.e5`);
    assert.ok(ask.accept.includes('c8f5') && ask.accept.includes('c6c5'), `${slug}: both moves are right`);
    assert.ok(ask.also.some((a) => a.num === other), `${slug}: ${other} is named as the other repertoire move`);
    assert.ok(!ask.alternatives.some((a) => a.san === '3...c5' || a.san === '3...Bf5'), `${slug}: a repertoire move shown as a mistake`);
  }
});

test('today’s round holds only what an answer can clear: each position once, still in its course, not graded today', () => {
  const now = new Date('2026-12-10T12:00:00Z');
  const before = new Date('2026-12-11T00:00:00Z');
  const card = (opening_id: string, position_key: string, extra: Partial<DeckCard> = {}): DeckCard => ({
    opening_id,
    position_key,
    state: 0,
    due: new Date('2026-12-09T12:00:00Z'),
    stability: 0,
    difficulty: 0,
    reps: 0,
    lapses: 0,
    last_review: null,
    last_day: null,
    ...extra,
  });
  const [first, second, third] = lineCards(opening('london'), opening('london').lines[0].slug);
  const reviewed = { reps: 3, state: 2, stability: 4, difficulty: 5, last_review: new Date('2026-12-05T12:00:00Z'), last_day: '2026-12-05' };
  const cards = [
    card('london', first),
    card('jobava', first),
    card('london', second, reviewed),
    card('london', '.'.repeat(64) + 'w'),
    card('retired', third),
    card('london', third, { last_day: '2026-12-10' }),
    card('london', third, { due: new Date('2026-12-12T12:00:00Z') }),
  ];
  const due = roundCards(cards, { before, today: '2026-12-10', now, opening: (id) => (openings.has(id) ? opening(id) : null) });
  assert.deepEqual(
    due,
    [
      { openingId: 'london', key: second },
      { openingId: 'london', key: first },
    ],
    'reviews first; a shared position once; no orphan, retired course, card graded today or card not yet due',
  );
  // Answered today in one course, a shared position is answered for every course's copy.
  const twin = roundCards([card('london', first), card('jobava', first, { last_day: '2026-12-10' })], {
    before,
    today: '2026-12-10',
    now,
    opening: (id) => (openings.has(id) ? opening(id) : null),
  });
  assert.deepEqual(twin, []);
});
