#!/usr/bin/env python3
"""Fetch the Lichess opening names and key them by position, for naming what a course reaches.

    .venv/bin/python3 .claude/skills/opening-research/scripts/opening-names.py
    .venv/bin/python3 .claude/skills/opening-research/scripts/opening-names.py --commit master

Writes src/content/opening-names.json: every named position in
https://github.com/lichess-org/chess-openings (a.tsv to e.tsv: eco, name, pgn), by EPD, so a
course position reached by another move order is named all the same. The dataset is CC0 (public
domain); the file records the source, the commit and the licence alongside the data.

Names and move orders are copied verbatim. The build decides how they read in the apps, and the
deepest named position along a line names the unnamed ones after it. The move order is kept so
the build can tell a position reached the dataset's way from one reached by transposition.

Not per course and not part of generate.py: the dataset changes a few times a year, and a re-run
only matters when it does. Pinned to a commit so a rebuild never renames a position by surprise.
"""
import argparse
import csv
import io
import json
import os
import sys
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chess                                            # noqa: E402
from _engine import ROOT                                # noqa: E402

REPO = "lichess-org/chess-openings"
COMMIT = "48a8c0e733facfdc9a3723fe882e51ec28014074"
OUT = os.path.join(ROOT, "src", "content", "opening-names.json")


def fetch(url):
    with urllib.request.urlopen(url, timeout=30) as r:
        return r.read().decode("utf-8")


def resolve(ref):
    """A branch name to the commit it points at, so the file records what it was built from."""
    data = json.loads(fetch(f"https://api.github.com/repos/{REPO}/commits/{ref}"))
    return data["sha"]


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--commit", default=COMMIT, help="a commit or branch of the dataset")
    args = ap.parse_args()
    commit = args.commit if len(args.commit) == 40 else resolve(args.commit)

    positions = {}
    rows = clashes = 0
    for part in "abcde":
        text = fetch(f"https://raw.githubusercontent.com/{REPO}/{commit}/{part}.tsv")
        for row in csv.DictReader(io.StringIO(text), delimiter="\t"):
            board = chess.Board()
            for token in row["pgn"].split():
                if not token[0].isdigit():
                    board.push_san(token)
            rows += 1
            epd = board.epd()
            if epd in positions:
                clashes += 1
                continue
            positions[epd] = [row["eco"], row["name"], row["pgn"]]

    head = {"source": f"https://github.com/{REPO}", "commit": commit, "licence": "CC0-1.0"}
    # One position a line, so a re-run's diff reads as the dataset's own changes.
    body = ",\n".join(f"{json.dumps(epd)}: {json.dumps(name, ensure_ascii=False)}"
                       for epd, name in positions.items())
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(json.dumps(head, indent=1)[:-2] + ',\n "positions": {\n' + body + "\n}}\n")
    print(f"{len(positions)} named positions from {rows} rows ({clashes} reached twice, first kept) "
          f"-> {os.path.relpath(OUT, ROOT)}")


if __name__ == "__main__":
    main()
