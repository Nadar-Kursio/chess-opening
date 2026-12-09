#!/usr/bin/env python3
"""The book moves among a course's inaccuracy marks: moves masters play, which no learner should see as `?!`.

    .venv/bin/python3 .claude/skills/opening-research/scripts/book.py scandinavian
    .venv/bin/python3 .claude/skills/opening-research/scripts/book.py --all       # every ported course

marks.py hangs an inaccuracy mark on any move that costs its player 50cp at depth 20, and in the
first moves of an opening that includes theory: 1...d5 against 1.e4 cost Black 52cp, so every
Scandinavian chapter opened with the course's own move marked `?!`, and the Jobava's signature
3.Bf4 against the King's Indian setup carried one too. A move masters choose often enough is a
book move, and a book move is never marked an inaccuracy (a blunder still is).

For every move the build would mark an inaccuracy (chapters, the deep dive, the continuation of
each deviation and the model games, from the shipped evals, on marks.py's bands), this asks the
masters explorer about the position before it. The move is book when masters played it in
--games (10) games or more and it is --share (1%) or more of the games there. Only those moves are
written, to src/content/book/<id>.json, with the counts that put them there; the build reads every
file and drops the inaccuracy mark from each. Generated: re-run it after the evals change
(generate.py does, right after the evals step). No engine: the masters explorer, cached under
.engine/lichess/.
"""
import argparse
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chess                                            # noqa: E402
from _course import generated, opening                  # noqa: E402
from _engine import ROOT                                # noqa: E402
from _lichess import Masters                            # noqa: E402
from engine.marks import BLUNDER, DECIDED, INACCURACY   # noqa: E402

GAMES = 10
SHARE = 1.0


def marked(op, scores):
    """(position before, SAN) for every move the build marks an inaccuracy, from the shipped scores."""
    out = []

    def walk(board, sans, first_marked):
        prev = scores.get(board.epd())
        for i, san in enumerate(sans):
            before = board.copy()
            board.push_san(san)
            after = scores.get(board.epd())
            if (i or first_marked) and prev is not None and after is not None:
                sign = 1 if before.turn == chess.WHITE else -1
                cost = sign * (prev - after)
                if INACCURACY <= cost < BLUNDER and sign * prev > -DECIDED:
                    out.append((before, san))
            prev = after

    # A line's and a game's first ply is the starting position; a deviation's first move carries
    # its authored severity instead of a mark (marks.classify), so only its continuation counts.
    for line in op["lines"] + ([op["deep"]] if op.get("deep") else []):
        walk(chess.Board(), line["moves"].split(), True)
    for prefix, entries in (op.get("branches") or {}).items():
        base = chess.Board()
        for san in prefix.split():
            base.push_san(san)
        for br in entries:
            walk(base.copy(), [br["san"]] + br.get("line", "").split(), False)
    for game in op.get("games") or []:
        walk(chess.Board(), game["moves"].split(), True)
    return out


def book_of(op_id, masters, games, share):
    evals = generated("evals", op_id)
    if not evals:
        raise SystemExit(f"no src/content/evals/{op_id}.json: run position-evals.py first")
    scores = {epd: s["v"] for epd, s in evals["scores"].items()}
    found, seen = {}, set()
    candidates = marked(opening(op_id), scores)
    for before, san in candidates:
        key = (before.epd(), san)
        if key in seen:
            continue
        seen.add(key)
        row = masters.lookup(before.epd())
        total = row["white"] + row["draws"] + row["black"]
        n = next((w + d + b for s, w, d, b in row["moves"] if s == san), 0)
        if total and n >= games and 100 * n / total >= share:
            found.setdefault(before.epd(), {})[san] = [n, round(100 * n / total, 1)]
    return found, len(seen)


def write(op_id, found, masters, games, share):
    out = os.path.join(ROOT, "src", "content", "book", f"{op_id}.json")
    body = ",\n".join(f"    {json.dumps(epd)}: {json.dumps(found[epd], separators=(',', ':'), ensure_ascii=False)}"
                      for epd in sorted(found))
    text = (f'{{\n  "source": {json.dumps(masters.source)},\n  "games": {games},\n  "share": {share},\n'
            f'  "positions": {{\n{body}\n  }}\n}}\n' if body else
            f'{{\n  "source": {json.dumps(masters.source)},\n  "games": {games},\n  "share": {share},\n'
            f'  "positions": {{}}\n}}\n')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w", encoding="utf-8") as f:
        f.write(text)
    return os.path.relpath(out, ROOT)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("openings", nargs="*")
    ap.add_argument("--all", action="store_true", help="every course in build.PORTED")
    ap.add_argument("--games", type=int, default=GAMES, help="master games with the move")
    ap.add_argument("--share", type=float, default=SHARE, help="...and its share (%%) of the games there")
    args = ap.parse_args()
    ids = list(args.openings)
    if args.all:
        import build
        ids += [i for i in build.PORTED if i not in ids]
    if not ids:
        ap.error("name a course, or --all")
    masters = Masters()
    started = time.time()
    for op_id in ids:
        found, checked = book_of(op_id, masters, args.games, args.share)
        path = write(op_id, found, masters, args.games, args.share)
        print(f"{op_id}: {checked} moves marked an inaccuracy, {sum(map(len, found.values()))} of them book; "
              f"wrote {path}", flush=True)
    print(f"{masters.asked} new masters lookups, {int(time.time() - started)} s")


if __name__ == "__main__":
    main()
