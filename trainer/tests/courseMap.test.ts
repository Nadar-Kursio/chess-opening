import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { chapterStarts, courseMap, mapAt, mapAtParam, mapLines, scoresheet, type MapBranch } from '../src/lib/courseMap.ts';
import { clubIndex } from '../src/lib/repertoire.ts';
import type { Catalog, Opening } from '../src/lib/types.ts';

// Runs against the real compiled course: CONTENT_DIR, else trainer/content (npm run content).
const ROOT = process.env.CONTENT_DIR ?? path.join(import.meta.dirname, '..', 'content');
const read = (name: string) => JSON.parse(readFileSync(path.join(ROOT, name), 'utf8'));
const opening = (id: string) => read(`openings/${id}.json`) as Opening;
const club = (id: string) => (existsSync(path.join(ROOT, 'club', `${id}.json`)) ? clubIndex(read(`club/${id}.json`)) : null);

const walk = (b: MapBranch, out: MapBranch[] = []) => {
  out.push(b);
  b.branches.forEach((c) => walk(c, out));
  return out;
};

test('a scoresheet numbers the first move and every White move', () => {
  const plies = [
    { num: '1...d5', san: 'd5', turn: 'b' as const },
    { num: '2.Bf4', san: 'Bf4', turn: 'w' as const },
    { num: '2...Nf6', san: 'Nf6', turn: 'b' as const },
  ];
  assert.deepEqual(scoresheet(plies), ['1...d5', '2.Bf4', 'Nf6']);
});

test('every chapter of every course sits on the map exactly once', () => {
  for (const { id } of (read('catalog.json') as Catalog).openings) {
    const op = opening(id);
    const placed = walk(courseMap(op, club(id))).flatMap((b) => b.chapters);
    assert.deepEqual(
      [...placed].sort((a, b) => a - b),
      op.lines.map((_, i) => i),
      id,
    );
  }
});

test('the London: 1.d4, then the replies, with the deep dive below the chapter it continues', () => {
  const map = courseMap(opening('london'), club('london'));
  const labels = (b: MapBranch) => b.moves.map((m) => m.label);
  assert.deepEqual(labels(map), ['1.d4']);
  assert.equal(map.chooser, 'you');
  assert.equal(map.club, null);
  const [d5, e5, nf6] = map.branches;
  assert.deepEqual(labels(d5), ['1...d5', '2.Bf4']);
  assert.equal(d5.chooser, 'them');
  assert.equal(e5.moves[0].label, '1...e5');
  assert.deepEqual(e5.chapters, [4]);
  assert.equal(nf6.moves[0].label, '1...Nf6');
  assert.deepEqual(nf6.chapters, [5]);
  const ne5 = d5.branches.find((b) => b.chapters.includes(0))!;
  assert.deepEqual(ne5.branches[0].chapters, [8]);
  // The replies the chapters take and the rest add up to the club games after 1.d4.
  assert.ok(d5.club! > 0 && e5.club! > 0 && nf6.club! > 0 && map.elsewhere! > 0);
  assert.ok(Math.abs(d5.club! + e5.club! + nf6.club! + map.elsewhere! - 100) < 0.5);
});

test('club numbers only where the opponent picks and the course ships them', () => {
  for (const id of ['london', 'carokann', 'ruylopez']) {
    for (const b of walk(courseMap(opening(id), club(id)))) {
      if (b.club !== null) assert.equal(b.chooser, 'them', id);
      if (b.club !== null) assert.ok(b.club >= 0 && b.club <= 100, id);
    }
  }
  const trap = walk(courseMap(opening('friedliver'), club('friedliver')));
  assert.ok(trap.every((b) => b.club === null && b.elsewhere === null));
  // Its chapters are taught from both chairs, so a fork above both belongs to neither.
  assert.equal(trap[0].chooser, null);
});

test('every move on the map is a stop on each chapter that plays it', () => {
  for (const { id } of (read('catalog.json') as Catalog).openings) {
    const op = opening(id);
    const lines = mapLines(op);
    assert.equal(lines.length, op.lines.length, id);
    for (const b of walk(courseMap(op, club(id)))) {
      for (const m of b.moves) {
        assert.ok(m.lines.length > 0, id);
        for (const l of m.lines) {
          const stop = lines[l].plies[m.ply];
          assert.ok(m.label.endsWith(stop.san), `${id} ${m.label} on line ${l}`);
          assert.equal(stop.fen, op.lines[l].plies[m.ply].fen, id);
        }
      }
      // A branch's chapters end on its last move.
      const last = b.moves.at(-1);
      if (last) for (const c of b.chapters) assert.equal(last.ply, op.lines[c].plies.length - 1, id);
    }
  }
});

test('a fork says whose move splits it and at which move number', () => {
  const london = courseMap(opening('london'), club('london'));
  assert.deepEqual(london.fork, { side: 'b', move: 1, chooser: 'them' });
  const caro = walk(courseMap(opening('carokann'), club('carokann')));
  assert.ok(caro.some((b) => b.fork?.chooser === 'you' && b.fork.side === 'b' && b.fork.move === 3));
  for (const id of ['london', 'carokann', 'ruylopez', 'friedliver']) {
    for (const b of walk(courseMap(opening(id), club(id)))) {
      assert.equal(b.fork !== null, b.branches.length > 1, id);
      if (b.fork) assert.ok(b.branches.every((c) => c.moves[0].label.startsWith(`${b.fork!.move}.`)), id);
    }
  }
  // Taught from both chairs: the split above both kinds of chapter is nobody's in particular.
  assert.equal(courseMap(opening('friedliver'), club('friedliver')).fork?.chooser ?? null, null);
});

test('a position on the map survives the URL, and a stale one is dropped', () => {
  const lines = mapLines(opening('carokann'));
  for (const [i, line] of lines.entries()) {
    for (const ply of [0, line.plies.length - 1]) assert.deepEqual(mapAt(mapAtParam(line, ply), lines), { line: i, ply });
  }
  const last = lines[0];
  assert.equal(mapAt(mapAtParam(last, last.plies.length), lines), null);
  assert.equal(mapAt('no-such-chapter.3', lines), null);
  assert.equal(mapAt(`${last.slug}.x`, lines), null);
  assert.equal(mapAt(`${last.slug}.-1`, lines), null);
  assert.equal(mapAt(null, lines), null);
});

test('a chapter starts from the last move the opponent picks on its way down the map', () => {
  const op = opening('vienna');
  const starts = chapterStarts(courseMap(op, club('vienna')));
  const exf4 = op.lines.findIndex((l) => l.slug === 'exf4');
  const start = starts.get(exf4)!;
  assert.equal(start.label, '3...exf4');
  assert.equal(op.lines[exf4].plies[start.ply].num, '3...exf4');
  for (const [i, s] of starts) {
    const ply = op.lines[i].plies[s.ply];
    assert.notEqual(ply.turn, op.orientation === 'white' ? 'w' : 'b', `${op.id}/${op.lines[i].slug}`);
  }
});
