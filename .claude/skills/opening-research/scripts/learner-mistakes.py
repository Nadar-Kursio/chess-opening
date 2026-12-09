#!/usr/bin/env python3
"""The mistakes club players on the learner's side really make in a course's chapters.

    .venv/bin/python3 .claude/skills/opening-research/scripts/learner-mistakes.py carokann
    .venv/bin/python3 .claude/skills/opening-research/scripts/learner-mistakes.py jobava --share 10

A coach names the natural wrong move before the student plays it. This finds them in the games:
at every position a chapter asks the learner to move (chapters and the deep dive, from the
course's chair), a move chosen by --share % (15%) or more of the club players there, in
--games (200) or more games, that the shipped verdicts (move-verdicts.py, depth 16) rate --cost
(60cp) or more below the best move. On the Caro-Kann, 44% of 4,903 club players answer the
Exchange's Nf3 line with 7...Bh5, which costs 1.45 pawns, and the note at that move never said so.

Each row says whether the course answers it: `note` when the note at that ply names the move (a
"Not 7...Bh5, because..." sentence), `branch` when a deviation entry from the learner's chair
covers it (Drill shows its `why` when the learner plays it). `MISSING` is a row to fix: one
sentence in the note (the move numbered, "7...Bh5", or after "not"), or a learner-side branch
entry with the reason. Exits 1 when any row is
MISSING, so check.py can count it.

No engine: the club counts come from the explorer cache (_lichess.Club, the course's month) and
the costs from src/content/verdicts/<id>.json, so it runs in seconds once generate.py has run.
"""
import argparse
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chess                                            # noqa: E402
from _course import club_counts, colour, generated, move_label, opening  # noqa: E402


def mistakes(op_id, share=15, games=200, cost=60):
    """Rows: (slug, ply, board, course SAN, club SAN, share, games, cost, answered by)."""
    op = opening(op_id)
    verdicts = (generated("verdicts", op_id) or {}).get("positions")
    if verdicts is None:
        raise SystemExit(f"no src/content/verdicts/{op_id}.json: run generate.py first")
    club, _ = club_counts(op_id, "design")
    side = colour(op["orientation"])
    learner_branches = {}
    for prefix, entries in (op.get("branches") or {}).items():
        board = chess.Board()
        for san in prefix.split():
            board.push_san(san)
        if board.turn == side:
            learner_branches[board.epd()] = {br["san"] for br in entries}
    rows, seen = [], set()
    for line in op["lines"] + ([op["deep"]] if op.get("deep") else []):
        if colour(line.get("side", op["orientation"])) != side:
            continue
        board = chess.Board()
        for ply, san in enumerate(line["moves"].split(), 1):
            epd = board.epd()
            if board.turn == side and epd not in seen:
                seen.add(epd)
                here = verdicts.get(epd)
                counts = club.get(epd) if here else None
                total = sum(counts.values()) if counts else 0
                if here and total >= games:
                    by_san = {v[0]: v[1] for v in here.values()}
                    sign = 1 if side == chess.WHITE else -1
                    best = max(sign * v for v in by_san.values())
                    note = line["notes"].get(ply, "")
                    for move, n in counts.most_common():
                        if 100 * n / total < share:
                            break
                        if move == san or move not in by_san or best - sign * by_san[move] < cost:
                            continue
                        # The move as a move: numbered ("7...Bh5"), with dots, or after "not". A
                        # bare "e6" is as likely the square ("the pawn on e6") as the move.
                        named = re.search(rf"(?:\d+\.(?:\.\.)?|\.\.\.|\bnot )\s*{re.escape(move)}(?![\w])", note,
                                          re.I)
                        answered = ("note" if named else
                                    "branch" if move in learner_branches.get(epd, ()) else "MISSING")
                        rows.append((line.get("slug") or line["name"], ply, board.copy(), san, move,
                                     100 * n / total, total, best - sign * by_san[move], answered))
            board.push_san(san)
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("opening")
    ap.add_argument("--share", type=float, default=15, help="club players choosing the move (%%)")
    ap.add_argument("--games", type=int, default=200, help="club games at the position")
    ap.add_argument("--cost", type=int, default=60, help="centipawns below the best move, by the verdicts")
    args = ap.parse_args()
    rows = mistakes(args.opening, args.share, args.games, args.cost)
    for slug, ply, board, san, move, pct, total, cost, answered in rows:
        print(f"  {answered:<8} {slug} ply {ply}: course {move_label(board, san)}; club players choose "
              f"{move_label(board, move)} {pct:.0f}% of {total:,}, which costs {cost / 100:.2f}")
    missing = sum(r[-1] == "MISSING" for r in rows)
    print(f"{len(rows)} common learner mistake(s), {missing} with nothing in the course about them")
    raise SystemExit(1 if missing else 0)


if __name__ == "__main__":
    main()
