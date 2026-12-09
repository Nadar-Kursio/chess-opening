#!/usr/bin/env python3
"""The engine's answer wherever a club opponent leaves a course, for the sparring end screen.

    nice -n 10 .venv/bin/python3 .claude/skills/opening-research/scripts/exits.py london queensgambit

When the sparring partner plays a club move the course has nothing after, the game ends with
"End of your prep". The browser can't search, so this does it ahead of time: for every opponent
position in the course's tree (_course.Tree, the tree the sparring partner walks) with enough
club games to be played from, every club move with at least --games games that leaves the course
is played, and Stockfish's best reply and a short line (ending on the learner's move) are stored.
The trainer shows them with an arrow, labelled as the engine's choice and not course theory.

Writes src/content/exits/<opening>.json, keyed by the position after the leaving move (EPD):
{"ply": plies played to reach it (for the move number), "best": SAN, "v": White's centipawns,
"n": mate in n when there is one, "line": "SAN ..."}.
Searches share .engine/sideline-cache.json with sidelines.py (same position, same depth), so a
sideline's exit already searched there costs nothing. Generated: never edit it. Re-run after
sidelines.py and club-moves.py whenever a course with club data changes.

The most-reached exits are searched first, and the file is rewritten every --every answers with
what is done so far beside the previous file's answers for the rest, so a run stopped after an
hour has already put its answers where the sparring game meets them most. Every search is in the
cache the moment it finishes: run it again and it resumes where it stopped. A run that changes no
answer leaves the file as it was, `generated` date and all.
"""
import argparse
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chess                                            # noqa: E402
from _course import THIN, Tree, club_counts, generated, opening  # noqa: E402
from _engine import ROOT                                # noqa: E402
from sidelines import SEARCH, Search, line_from_pv      # noqa: E402

MATE = 10000


def plies(op, tree):
    """Plies played to reach each position the module names, for a move number.

    The tree's own roads first; then every authored sequence, because the committed club file
    (club-moves.py) also holds positions the sparring tree never walks into, such as the far side
    of a learner's alternative move order, and the build asks for an answer at those too."""
    out = {epd: len(path) for epd, path in tree.path.items()}

    def walk(sans):
        board = chess.Board()
        for i, san in enumerate(sans):
            out.setdefault(board.epd(), i)
            board.push_san(san)
        out.setdefault(board.epd(), len(sans))

    for line in op["lines"] + ([op["deep"]] if op.get("deep") else []):
        walk(line["moves"].split())
    for prefix, entries in (op.get("branches") or {}).items():
        for br in entries:
            walk(prefix.split() + [br["san"]] + br.get("line", "").split())
    for item in tree.sidelines:
        if item.get("line"):
            walk(item["moves"].split() + [item["reply"]] + item["line"].split())
    return out


def leaving_positions(tree, counts, min_games, depth_of):
    """Positions after a club move that leaves the course: {epd: (games, ply)}.

    Every opponent position the club file has, not only the tree's: the build checks them all."""
    out = {}
    for epd in set(tree.moves) | set(counts):
        board = chess.Board(epd + " 0 1")
        if board.turn == tree.side:
            continue
        club = counts.get(epd)
        if not club or sum(club.values()) < THIN:
            continue
        for san, n in club.items():
            if n < min_games:
                continue
            b = board.copy()
            b.push_san(san)
            if tree.goes_on(b.epd()):
                continue
            if not list(b.legal_moves):
                continue
            # The earliest move number a position is reached at: the set above has no order of its
            # own, and taking whichever route came first gave the same position a different `ply`
            # from one run to the next.
            ply = depth_of.get(epd, 0) + 1
            prior = out.get(b.epd(), (0, ply))
            out[b.epd()] = (prior[0] + n, min(prior[1], ply))
    return out


def write(out, engine, source, games, answers):
    """Write the exits file; False, touching nothing, when it would say what it already says."""
    if os.path.exists(out):
        with open(out, encoding="utf-8") as f:
            old = json.load(f)
        if (old.get("positions"), old.get("engine"), old.get("source"), old.get("games")) == \
                (answers, engine, source, games):
            return False
    os.makedirs(os.path.dirname(out), exist_ok=True)
    body = ",\n".join(f"    {json.dumps(epd)}: {json.dumps(answers[epd], separators=(',', ':'), ensure_ascii=False)}"
                      for epd in sorted(answers))
    with open(out, "w", encoding="utf-8") as f:
        f.write(f'{{\n  "engine": {json.dumps(engine)},\n  "depth": {SEARCH},\n'
                f'  "generated": "{time.strftime("%Y-%m-%d", time.gmtime())}",\n'
                f'  "source": {json.dumps(source)},\n  "games": {games},\n'
                f'  "positions": {{\n{body}\n  }}\n}}\n')
    return True


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("openings", nargs="+")
    ap.add_argument("--games", type=int, default=10, help="club games a leaving move needs to be answered")
    ap.add_argument("--threads", type=int, default=1)
    ap.add_argument("--every", type=int, default=100, help="rewrite the file after this many answers")
    ap.add_argument("--lock", help="a lock file to hold only while the engine searches (generate.py passes the box's)")
    args = ap.parse_args()

    search = Search(args.threads, args.lock)
    try:
        for op_id in args.openings:
            if generated("club", op_id) is None:
                print(f"{op_id}: no src/content/club/{op_id}.json, so no sparring and nothing to answer")
                continue
            op = opening(op_id)
            tree = Tree(op)
            counts, source = club_counts(op_id, "spar")
            todo = leaving_positions(tree, counts, args.games, plies(op, tree))
            done = sum(1 for epd in todo if f"{epd}|{SEARCH}|" in search.cache or f"{epd}|{SEARCH}||cap" in search.cache)
            print(f"{op_id}: {len(todo)} positions after a club move that leaves the course"
                  + (f", {done} already searched" if done else ""), flush=True)
            out = os.path.join(ROOT, "src", "content", "exits", f"{op_id}.json")
            previous = (generated("exits", op_id) or {}).get("positions", {})
            started = time.time()
            answers = {}
            for i, (epd, (games, ply)) in enumerate(sorted(todo.items(), key=lambda kv: -kv[1][0]), 1):
                board = chess.Board(epd + " 0 1")
                ev, pv = search.score(board, SEARCH)
                if not pv:
                    continue
                line = line_from_pv(board, pv)
                entry = {"ply": ply, "best": board.san(pv[0]), "v": ev, "line": " ".join(line)}
                if abs(ev) >= MATE - 500:
                    entry["n"] = (MATE - abs(ev)) * (1 if ev > 0 else -1)
                old = previous.get(epd)
                if old and {k: v for k, v in old.items() if k != "ply"} == {k: v for k, v in entry.items() if k != "ply"}:
                    entry = old     # the same answer: keep its move number, so a rerun changes nothing
                answers[epd] = entry
                if i % 25 == 0 or i == len(todo):
                    left = (len(todo) - i) * (time.time() - started) / i
                    print(f"  {i}/{len(todo)}  {int(left // 60)} min left", flush=True)
                if i % args.every == 0 and i < len(todo):
                    write(out, search.name, source, args.games, {**previous, **answers})
            if write(out, search.name, source, args.games, answers):
                print(f"wrote {os.path.relpath(out, ROOT)}: {len(answers)} answers", flush=True)
            else:
                print(f"{os.path.relpath(out, ROOT)} unchanged: {len(answers)} answers", flush=True)
    finally:
        search.quit()


if __name__ == "__main__":
    main()
