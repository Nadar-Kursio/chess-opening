#!/usr/bin/env python3
"""Every authored severity against the band marks.py gives the same move on the shipped evals.

    .venv/bin/python3 .claude/skills/opening-research/scripts/bands.py vienna

The learner sees two verdicts on a deviation: the course's `severity` in its text, and the move
mark (`?!`, `??`) the trainer derives from the shipped depth-20 evals with marks.py's bands. When
they disagree, the page calls a move fine beside an inaccuracy mark. verify-branches.py's wide
bands and its `≈` catch this only for the rows it searches; this reads the evals the course
ships, so it takes a second and covers every branch entry on both sides.

The cost is the eval before the move minus the eval after it, from the mover's side, and the band
is marks.py's: `blunder` from BLUNDER (300cp), `inaccuracy` from INACCURACY (50cp), `playable`
below, and nothing short of a blunder counts in a position its mover already scores DECIDED
(250cp) behind. A row whose either position is unscored is counted, not judged: run
generate.py. No engine, no network. Exits 1 when any severity is off its band.
"""
import argparse
import importlib.util
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chess                                            # noqa: E402
from _course import generated, move_label, opening      # noqa: E402

_spec = importlib.util.spec_from_file_location(
    "verify_branches", os.path.join(os.path.dirname(os.path.abspath(__file__)), "verify-branches.py"))
verify_branches = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(verify_branches)


def off_bands(op, scores):
    """Rows (label, severity, cost, band) for every entry off its band, and the unscored entries."""
    off, unscored = [], []
    for prefix, entries in (op.get("branches") or {}).items():
        base = chess.Board()
        for san in prefix.split():
            base.push_san(san)
        sign = 1 if base.turn == chess.WHITE else -1
        for br in entries:
            after = base.copy()
            after.push_san(br["san"])
            label = move_label(base, br["san"])
            if base.epd() not in scores or after.epd() not in scores:
                unscored.append(label)
                continue
            before = sign * scores[base.epd()]
            cost = before - sign * scores[after.epd()]
            band = verify_branches.marks_band(cost, before)
            if verify_branches.off_band(br["severity"], cost, before) > 0:
                off.append((f"{' '.join(prefix.split()[-2:])} {label}", br["severity"], cost, band))
    return off, unscored


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("opening")
    args = ap.parse_args()
    op = opening(args.opening)
    evals = generated("evals", args.opening)
    if not evals:
        raise SystemExit(f"no src/content/evals/{args.opening}.json: run generate.py first")
    scores = {epd: v["v"] for epd, v in evals["scores"].items()}
    off, unscored = off_bands(op, scores)
    for label, severity, cost, band in off:
        print(f"!! {label:<24} {severity:<10} costs {cost:+5d}cp from the mover's side: marks.py says {band}")
    if unscored:
        print(f"-- unscored: {', '.join(unscored[:12])}{' ...' if len(unscored) > 12 else ''}")
    total = sum(len(entries) for entries in (op.get("branches") or {}).values())
    print(f"{len(off)} of {total} severities off marks.py's bands, {len(unscored)} unscored")
    raise SystemExit(1 if off else 0)


if __name__ == "__main__":
    main()
