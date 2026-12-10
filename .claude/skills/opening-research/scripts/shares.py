#!/usr/bin/env python3
"""Every club share the course quotes, against how many club games stand behind it.

    .venv/bin/python3 .claude/skills/opening-research/scripts/shares.py vienna
    .venv/bin/python3 .claude/skills/opening-research/scripts/shares.py vienna --floor 100

"Six club players in ten develop the knight" is a claim about a position, and from 12 games it is
noise: the Vienna's review found shares quoted from 5 to 22. A sentence with a share word ("one in
four", "half of club players", "a third of club players", "N%") about club players has to sit at
a position with at least --floor (50) club games in the course's month. The positions it can mean
are the ones verify-prose.py judges a sentence against: the ply its note hangs off, the one
before, the end of the line, and every position the sentence spells out (or, when it spells none,
every one the text spelled before it), with the one before each spelled move (a share is about the
choice there). It fails only when none of them has the games.
A sentence about the masters is not checked.

No engine. The counts come from the explorer cache (_lichess.Club, the course's month), so a
position not cached yet is asked for on the box-wide queue. The course's month is CLUB_MONTHS when
set, else its club file's `window`, else, for a file made before windows were recorded, the month
its `source` names (_course.implied_month). Exits 1 when any share is thin.
"""
import argparse
import importlib.util
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _course import club_counts, implied_month, opening  # noqa: E402

_spec = importlib.util.spec_from_file_location(
    "verify_prose", os.path.join(os.path.dirname(os.path.abspath(__file__)), "verify-prose.py"))
verify_prose = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(verify_prose)

FLOOR = 50
COUNT = r"(?:one|two|three|four|five|six|seven|eight|nine|\d+)"
SHARE = re.compile(
    rf"\b{COUNT} (?:club )?(?:players? )?(?:in|out of) (?:two|three|four|five|six|seven|eight|nine|ten|\d+)\b"
    r"|\b(?:half|a third|a quarter|a fifth|a tenth|two thirds|three quarters)(?: of)? (?:all )?(?:the )?"
    r"(?:club )?(?:players|games)\b"
    r"|\b\d+(?:\.\d+)?(?:%| per ?cent)", re.I)
CLUB = re.compile(r"\b(?:club|players?)\b", re.I)
MASTERS = re.compile(r"\bmasters?\b|\brecord\b", re.I)


def boards_for(moves, ply, trail, start, stop):
    """The positions a sentence can mean, and the one before each move it spells out. A sentence
    that spells no moves can mean any position the text spelled before it: "A third of club
    players fall into it" points back at the mistake, not at the end of the line."""
    out = verify_prose.candidates(moves, ply, trail, start, stop)
    if not any(start <= at < stop for at, _ in trail):
        out += [b for at, b in trail if at < start]
    for board in list(out):
        if board.move_stack:
            before = board.copy()
            before.pop()
            out.append(before)
    return out


def thin_shares(op, club, floor=FLOOR):
    """Rows (where, phrase, most games behind it, sentence) for every share under the floor; the games
    are None when a position it can mean is not cached and LICHESS_OFFLINE is set."""
    rows = []
    for where, moves, ply, text, _ in verify_prose.texts(op):
        if not text or not SHARE.search(text):
            continue
        trail = []
        for _ in verify_prose.cited_moves(text, moves, loose=not isinstance(moves, str), trail=trail):
            pass
        for start, stop, sentence in verify_prose.sentences(text):
            found = SHARE.search(sentence)
            if not found or not CLUB.search(sentence) or MASTERS.search(sentence):
                continue
            boards = boards_for(moves, ply, trail, start, stop)
            if not boards:
                continue
            games, unknown = 0, False
            for board in boards:
                try:
                    games = max(games, sum((club.get(board.epd()) or {}).values()))
                except SystemExit as e:
                    if "LICHESS_OFFLINE" not in str(e):
                        raise
                    unknown = True
                if games >= floor:
                    break
            if games < floor:
                rows.append((where, found.group(0), None if unknown else games, sentence.strip()))
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("opening")
    ap.add_argument("--floor", type=int, default=FLOOR, help="club games a quoted share needs behind it")
    args = ap.parse_args()
    # The month the course's numbers came from, when its club file predates recorded windows.
    if not os.environ.get("CLUB_MONTHS") and implied_month(args.opening):
        os.environ["CLUB_MONTHS"] = implied_month(args.opening)
    club, source = club_counts(args.opening, "design")
    rows = thin_shares(opening(args.opening), club, args.floor)
    thin = [row for row in rows if row[2] is not None]
    for where, phrase, games, sentence in thin:
        print(f"!! {where}: '{phrase}' from {games} club games\n   {sentence[:220]}")
    unchecked = len(rows) - len(thin)
    if unchecked:
        print(f"-- {unchecked} share(s) unchecked: positions not cached, and LICHESS_OFFLINE is set")
    print(f"{len(thin)} share(s) quoted from under {args.floor} club games ({source})"
          + (f", {unchecked} unchecked offline" if unchecked else ""))
    raise SystemExit(1 if thin else 0)


if __name__ == "__main__":
    main()
