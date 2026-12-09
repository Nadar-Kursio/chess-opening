#!/usr/bin/env python3
"""The book moves among a course's inaccuracy marks: moves masters play, which no learner should see as `?!`.

    .venv/bin/python3 .claude/skills/opening-research/scripts/book.py scandinavian
    .venv/bin/python3 .claude/skills/opening-research/scripts/book.py --all       # every ported course

marks.py hangs an inaccuracy mark on any move that costs its player 50cp at depth 20, and in the
first moves of an opening that includes theory. A main-line move masters choose is a book move,
and a book move is never marked an inaccuracy (a blunder still is). A move is book in a course
when all three hold:

  - masters chose it in --share (10%) or more of the games at the position, and the position has
    --games (200) or more master games: a main line, not a move tried once in forty;
  - the course is not a trap course (section "traps"): a trap course is built on the opponent's
    mistakes, and its bait is found by its mark (trainer/src/lib/gameTraps.ts);
  - the course does not author the move as a deviation of severity inaccuracy or worse at that
    position: the learner must not read "the first mistake" beside a move with no mark.

For every move the build would mark an inaccuracy (chapters, the deep dive, the continuation of
each deviation, the model games and the generated sidelines, from the shipped evals, on marks.py's
bands), this asks the masters explorer about the position before it, and writes the moves that
pass, with the counts that put them there, to src/content/book/<id>.json. The build reads the
course's own file and drops the inaccuracy mark from each. Generated: re-run it after the evals
change (generate.py does, right after the evals step). No engine: the masters explorer, cached
under .engine/lichess/.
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

GAMES = 200
SHARE = 10.0
AUTHORED = ("inaccuracy", "blunder")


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
    for item in (generated("sidelines", op["id"]) or {}).get("sidelines", []):
        if item.get("line"):
            walk(chess.Board(), (item["moves"] + " " + item["reply"] + " " + item["line"]).split(), True)
    return out


def authored_mistakes(op):
    """(position, SAN) of every deviation the course itself calls an inaccuracy or a blunder."""
    out = set()
    for prefix, entries in (op.get("branches") or {}).items():
        board = chess.Board()
        for san in prefix.split():
            board.push_san(san)
        out.update((board.epd(), br["san"]) for br in entries if br["severity"] in AUTHORED)
    return out


def book_of(op_id, masters, games, share):
    evals = generated("evals", op_id)
    if not evals:
        raise SystemExit(f"no src/content/evals/{op_id}.json: run position-evals.py first")
    scores = {epd: s["v"] for epd, s in evals["scores"].items()}
    op = opening(op_id)
    found, seen = {}, set()
    if op.get("section") == "traps":
        return found, 0
    mistakes = authored_mistakes(op)
    for before, san in marked(op, scores):
        key = (before.epd(), san)
        if key in seen:
            continue
        seen.add(key)
        if key in mistakes:
            continue
        row = masters.lookup(before.epd())
        total = row["white"] + row["draws"] + row["black"]
        n = next((w + d + b for s, w, d, b in row["moves"] if s == san), 0)
        if total >= games and 100 * n / total >= share:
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
    ap.add_argument("--games", type=int, default=GAMES, help="master games at the position")
    ap.add_argument("--share", type=float, default=SHARE, help="...and the move's share (%%) of them")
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
