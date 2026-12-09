#!/usr/bin/env python3
"""Count what master (and club) games actually did from a position, so a `record` is never guessed.

    explorer.py "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 O-O c3 d5"
    explorer.py --file positions.txt --top 8
    explorer.py --club "d4 d5 Nc3 Nf6 Bf4"                  # club replies beside the masters'
    explorer.py --line "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5" --course carokann
    explorer.py --follow 10 "e4 c6 d4 d5 e5"                 # the masters' main line, 10 plies on

Each position prints how many master games reached it, how they finished, the
replies played from it and the best-known games there. The score line is the one
a line's `record` key ships: White wins / draws / Black wins, as percentages of
the games that got there, whole numbers adding up to exactly 100. Fewer than 50
master games make no record (_lichess.RECORD_FLOOR): a bar over a dozen games is noise.

--line is the line card: one row per ply of a move sequence, with the share of club
players and of masters who chose the move played, each side's most played move when it
is another, and the shipped depth-20 eval after it with marks.py's band (?! inaccuracy,
?? blunder, from the evals files of every course, so a line the course doesn't play yet
shows `-`). It replaces the one-off club/linecheck/mainline scripts four sessions wrote.
--follow N plays the masters' most played move from the end of the position, N plies,
and prints the same card.

The games are the Lichess masters explorer's: over-the-board games between
players rated 2200 and up, a position at a time (_lichess.Masters, cached under
.engine/lichess/). Club games are the Lichess database's 1200-2000 rated games in
the course's month (--course, else the latest whole month; needs the token).
Positions are matched by EPD, so a game that transposes into the position is
counted. A game id it lists prints as PGN with `dossier.py --pgn <id>`, which is
how a model game is taken from real moves.
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
try:
    import chess                                        # noqa: E402
except ModuleNotFoundError:
    raise SystemExit("run this under the project venv: .venv/bin/python3 "
                     ".claude/skills/opening-research/scripts/explorer.py …")
from _engine import ROOT                                # noqa: E402
from _lichess import Club, Masters                      # noqa: E402
from engine.marks import BLUNDER, DECIDED, INACCURACY   # noqa: E402


def board_of(prefix):
    board = chess.Board()
    for san in prefix.split():
        board.push_san(san)
    return board


def shipped_scores():
    """White's depth-20 score of every position any course ships, by EPD."""
    out = {}
    folder = os.path.join(ROOT, "src", "content", "evals")
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        with open(os.path.join(folder, name), encoding="utf-8") as f:
            out.update({epd: s["v"] for epd, s in json.load(f)["scores"].items()})
    return out


def share(rows, san):
    """(share of `san` in [san, w, d, b] rows, the most played SAN, total games)."""
    total = sum(sum(r[1:]) for r in rows)
    if not total:
        return None, None, 0
    mine = next((sum(r[1:]) for r in rows if r[0] == san), 0)
    return 100 * mine / total, rows[0][0], total


def band(before, after, white_moved):
    """marks.py's band for a move, from White-side scores either side of it."""
    if before is None or after is None:
        return ""
    sign = 1 if white_moved else -1
    cost = sign * (before - after)
    if cost >= BLUNDER:
        return "??"
    if cost >= INACCURACY and sign * before > -DECIDED:
        return "?!"
    return ""


def card(sans, masters, club, scores):
    """One row per ply: who chose the move played, and what the engine made of it."""
    board = chess.Board()
    print(f"  {'move':<10} " + ("club, then " if club is not None else "") + "masters: share of the move played; eval after it")
    for san in sans:
        epd = board.epd()
        label = f"{board.fullmove_number}.{'..' if board.turn == chess.BLACK else ''}{san}"
        m_share, m_top, m_games = share(masters.lookup(epd)["moves"], san)
        cells = []
        if club is not None:
            c_share, c_top, c_games = share(club.results(epd), san)
            cells.append("-" if c_share is None else
                         f"{c_share:4.0f}% of {c_games:>6,}" + (f" (top {c_top})" if c_top != san else ""))
        cells.append("-" if m_share is None else
                     f"{m_share:4.0f}% of {m_games:>6,}" + (f" (top {m_top})" if m_top != san else ""))
        before = scores.get(epd)
        white = board.turn == chess.WHITE
        board.push_san(san)
        after = scores.get(board.epd())
        ev = "-" if after is None else f"{after / 100:+.2f}"
        print(f"  {label:<10} " + "   ".join(cells) + f"   {ev}{band(before, after, white)}")


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("positions", nargs="*", help="SAN prefixes, e.g. \"e4 e5 Nf3 Nc6 Bb5\"")
    p.add_argument("--file", help="one SAN prefix per line; # comments and blanks ignored")
    p.add_argument("--top", type=int, default=6, help="replies to list per position")
    p.add_argument("--games", type=int, default=3, help="best-known games to list per position")
    p.add_argument("--club", action="store_true", help="list club replies beside the masters'")
    p.add_argument("--line", help="a move sequence: print the line card, a row per ply")
    p.add_argument("--follow", type=int, metavar="N", help="extend each position by the masters' most played "
                   "move, N plies, and print the line card")
    p.add_argument("--course", help="take the club month from this course's committed club file")
    args = p.parse_args()

    masters = Masters()
    club = None
    if args.club or args.line or args.follow:
        if args.club or args.course:
            from _course import club_window
            club = Club(*club_window(args.course)) if args.course else Club()
    if args.line or args.follow:
        scores = shipped_scores()
        sequences = [args.line] if args.line else []
        for prefix in args.positions:
            sans = prefix.split()
            board = board_of(prefix)
            for _ in range(args.follow or 0):
                rows = masters.lookup(board.epd())["moves"]
                if not rows:
                    break
                sans.append(rows[0][0])
                board.push_san(rows[0][0])
            sequences.append(" ".join(sans))
        for sequence in sequences:
            try:
                board_of(sequence)
            except Exception as e:
                raise SystemExit(f"'{sequence}' is not playable: {e}")
            print(f"\n{sequence}" + (f"\n  club: {club.source}" if club else ""))
            card(sequence.split(), masters, club, scores)
        return

    prefixes = list(args.positions)
    if args.file:
        with open(args.file, encoding="utf-8") as f:
            prefixes += [ln.split("#")[0].strip() for ln in f]
    prefixes = [x for x in prefixes if x]
    if not prefixes:
        raise SystemExit("nothing to look up — pass a SAN prefix, --line or --file")

    print(f"{len(prefixes)} position(s), from the {masters.source}"
          + (f"; club: {club.source}" if club else ""), file=sys.stderr)
    for prefix in prefixes:
        try:
            epd = board_of(prefix).epd()
        except Exception as e:
            raise SystemExit(f"'{prefix}' is not playable: {e}")
        row = masters.lookup(epd)
        games = row["white"] + row["draws"] + row["black"]
        record = masters.record(epd, len(prefix.split()))
        print(f"\n{prefix}")
        if not games:
            print("  no master games reached this position")
        else:
            print(f"  {games} games — white {100 * row['white'] / games:.0f}%  draw {100 * row['draws'] / games:.0f}%  "
                  f"black {100 * row['black'] / games:.0f}%  (white scores {100 * (row['white'] + row['draws'] / 2) / games:.1f}%)")
            if record:
                print(f'  "record": {{"at": {record["at"]}, "games": {games}, '
                      f'"white": {record["white"]}, "draw": {record["draw"]}, "black": {record["black"]}}},')
            else:
                print("  too few master games for a record (under 50)")
            for san, w, d, b in row["moves"][:args.top]:
                n = w + d + b
                print(f"    {san:6s} {n:6d}  {100 * n / games:4.1f}%")
            for g in row["games"][:args.games]:
                print(f"    game {g['id']}  {g['white']} - {g['black']}, {g['year']} ({g['result']})")
        if club is not None:
            rows = club.results(epd)
            total = sum(sum(r[1:]) for r in rows)
            print(f"  club: {total:,} games" if total else "  club: no games")
            for san, w, d, b in rows[:args.top]:
                n = w + d + b
                print(f"    {san:6s} {n:6d}  {100 * n / total:4.1f}%")


if __name__ == "__main__":
    main()
