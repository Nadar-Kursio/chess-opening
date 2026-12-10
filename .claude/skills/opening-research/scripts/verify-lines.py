#!/usr/bin/env python3
"""Play every concrete line the prose spells out, and score the ones that claim to win something.

    .venv/bin/python3 .claude/skills/opening-research/scripts/verify-lines.py vienna --lock .../.heavy.lock
    .venv/bin/python3 .claude/skills/opening-research/scripts/verify-lines.py vienna --cached   # no engine

The Vienna's review found its errors in text no tool read closely: a plan card's "13.Bg5+ wins the
queen on d8 straight away" that ignored 13...Kxg5, a "step it to d5" that ignored ...c6, a model
game's material count. verify-prose.py --check proves each numbered move legal and judges the
eval words; this reads the lines themselves, in every piece of prose (plan cards' `point`, `next`
and `endgame`, `theory`, `progression`, notes, branch `why`s and model-game notes):

  broken     a line that breaks off: in "13.Bg5+ Kxg5 14.Nf7+", a later move of the run that
             cannot be played after the ones before it. verify-prose.py --check fails a numbered
             move that is illegal, but drops such a tail silently, as ordinary prose. A line
             about a position the text only describes ("if the knight goes to e4 instead,
             7.Qxd5 Qxd5?") is an intended exception: prose-allow.json, with the move as `claim`.
  claims     every sentence that spells a line and says it wins something ("wins the queen",
             "picks up a pawn", "a piece up"): the move that claims it, the engine's eval after it
             from the claimant's side, the engine's reply there (the move the sentence may be
             ignoring) and the eval at the end of the line. The claimant is the other side when
             the claiming move is written with `?` or `??`, else the side the sentence names ("and
             Black is a pawn up", "you win"), else the side the move walks into it against, else
             the mover. It is `doubt` when the eval after the claiming move turns the claim over:
             under half the material claimed for a piece or more (a piece 150cp, a rook 250, the
             queen or mate 300), below 0 for a pawn or the exchange (a pawn won is often a pawn of
             compensation given), below -100 for material won back. Read the line against the
             reply.

Evals come from the shipped files first, then the sideline cache (.engine/sideline-cache.json,
depth 20, shared with sidelines.py, exits.py and trap-scan.py), then Stockfish, capped at
SEARCH_NODES (5 million here unless set: these positions are lopsided by design). `--cached` never
starts the engine and counts what it could not score; check.py runs it that way. Exits 1 on a
broken line.
"""
import argparse
import importlib.util
import json
import os
import re
import sys

os.environ.setdefault("SEARCH_NODES", "5000000")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chess                                            # noqa: E402
from _course import opening                             # noqa: E402
from _engine import ROOT                                # noqa: E402
from sidelines import SEARCH, Search                    # noqa: E402

_spec = importlib.util.spec_from_file_location(
    "verify_prose", os.path.join(os.path.dirname(os.path.abspath(__file__)), "verify-prose.py"))
verify_prose = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(verify_prose)

GAIN = re.compile(r"\b(?:wins?|winning|won|picks? up|nets?|collects?)\b(?: back)?[^.;:]{0,30}?\b(?:the |a |an |two |"
                  r"both |another |more |an extra )?(?P<what>queen|rook|piece|knight|bishop|pawns?|exchange|material)\b"
                  r"|\b(?:a|an extra|two|a whole) (?P<up>pawns?|piece|rook|exchange) up\b"
                  r"|\b(?P<mate>mates?|checkmate)\b", re.I)
WORTH = {"queen": 9, "rook": 5, "piece": 3, "knight": 3, "bishop": 3, "exchange": 2, "pawn": 1, "pawns": 2,
         "material": 1, "mate": 6}
DOUBT = 50          # centipawns per pawn claimed, below which the eval doubts the claim
CAP = 300
SUBJECT = re.compile(r"\b(White|Black|you|your)\b", re.I)
INTO = re.compile(r"\b(?:walks? into|runs? into|allows?|drops?|loses?|hangs?)\b", re.I)
NEGATED = re.compile(r"\b(?:not|cannot|can't|never|no longer)\b(?: be)?\s*$", re.I)


class Scorer:
    """White's score and the engine's move for a position: shipped evals, then the cache, then the engine."""

    def __init__(self, cached, threads, lock):
        self.shipped = verify_prose.shipped_scores()
        self.cached = cached
        self.search = None
        self.threads, self.lock = threads, lock
        self.cache = {}
        path = os.path.join(ROOT, ".engine", "sideline-cache.json")
        if cached and os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                self.cache = json.load(f)

    def __call__(self, board):
        if board.is_game_over():
            outcome = board.outcome()
            return (0 if outcome.winner is None else 10000 if outcome.winner else -10000), None
        if self.cached:
            key = f"{board.epd()}|{SEARCH}|"
            hit = self.cache.get(key) or self.cache.get(f"{key}|cap")
            if hit is None:
                return self.shipped.get(board.epd()), None
            return self.shipped.get(board.epd(), hit[0]), chess.Move.from_uci(hit[1][0]) if hit[1] else None
        if self.search is None:
            self.search = Search(self.threads, self.lock)
        ev, pv = self.search.score(board, SEARCH)
        return self.shipped.get(board.epd(), ev), pv[0] if pv else None

    def quit(self):
        if self.search:
            self.search.quit()


def runs(text):
    """Every spelled line: [offset of each move], a numbered move and the bare moves straight after it."""
    out = []
    for m in verify_prose.NUMBERED.finditer(text):
        offsets, end = [m.start()], m.end()
        while (nxt := verify_prose.BARE.match(text, end)):
            offsets.append(nxt.start())
            end = nxt.end()
        out.append(offsets)
    return out


def label(board):
    """'13.Bg5+' / '13...Kxg5' for the move that reached `board`."""
    before = board.copy()
    move = before.pop()
    return f"{before.fullmove_number}.{'..' if before.turn == chess.BLACK else ''}{before.san(move)}"


def claimant(between, claim, learner):
    """Who the sentence says wins. The other side when the claiming move is written as a mistake
    ("6...cxb5?? is mate in one"); else the side the sentence names between the move and the claim
    ("and Black is a pawn up", "you win"); else the other side when the move walks into it ("8...Ke7
    walks into mate"); else the side that played the move."""
    written = between.split()[:1]
    if written and "?" in written[0]:
        return claim.turn
    named = SUBJECT.findall(between)
    if named:
        return {"white": chess.WHITE, "black": chess.BLACK}.get(named[-1].lower(), learner)
    return claim.turn if INTO.search(between) else not claim.turn


def read(op, score):
    """(broken lines, claim rows) for every piece of prose in the course."""
    illegal, claims = [], []
    for where, moves, ply, text, ctx in verify_prose.texts(op):
        if not text:
            continue
        loose = not isinstance(moves, str)
        learner = chess.WHITE if ctx.get("side", op["orientation"]) == "white" else chess.BLACK
        trail = []
        for _ in verify_prose.cited_moves(text, moves, loose=loose, trail=trail):
            pass
        reached = {at for at, _ in trail}
        for offsets in runs(text):
            if offsets[0] in reached and any(at not in reached for at in offsets[1:]):
                stop = next(at for at in offsets[1:] if at not in reached)
                sentence = verify_prose.sentence_at(text, stop)
                if not any(word in sentence.lower() for word in verify_prose.DELIBERATE):
                    token = verify_prose.BARE.match(text, stop).group(1)
                    illegal.append((where, token, sentence))
        for start, stop, sentence in verify_prose.sentences(text):
            gain = GAIN.search(sentence)
            spelled = [(at, b) for at, b in trail if start <= at < stop]
            if not gain or not spelled or NEGATED.search(sentence[:gain.start()]):
                continue
            at_gain = start + gain.start()
            before = [(at, b) for at, b in spelled if at < at_gain]
            claim = before[-1][1] if before else spelled[0][1]
            last = spelled[-1][1]
            what = (gain.group("what") or gain.group("up") or "mate").lower()
            between = text[before[-1][0]:at_gain] if before else sentence[:gain.start()]
            sign = 1 if claimant(between, claim, learner) == chess.WHITE else -1
            ev, reply = score(claim)
            end_ev = score(last)[0] if last.fen() != claim.fen() else ev
            # A pawn won is often given back as compensation, and winning material back only has to
            # leave the claimant standing: the claims worth a doubt are the ones the eval turns over,
            # like "13.Bg5+ wins the queen" against 13...Kxg5.
            back = "back" in gain.group(0).lower() or sentence[gain.end():gain.end() + 5] == " back"
            want = -2 * DOUBT if back else 0 if WORTH[what] < 3 else min(CAP, DOUBT * WORTH[what])
            row = {"where": where, "sentence": sentence.strip(), "claim": label(claim) if claim.move_stack else "start",
                   "says": gain.group(0), "ev": None if ev is None else sign * ev,
                   "reply": claim.san(reply) if reply else None,
                   "end": None if end_ev is None else sign * end_ev, "want": want}
            row["status"] = "unscored" if ev is None else "doubt" if sign * ev < want else "ok"
            claims.append(row)
    return illegal, claims


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("opening")
    ap.add_argument("--cached", action="store_true", help="never start the engine: score from the files and cache")
    ap.add_argument("--all", action="store_true", help="print every claim, not only the doubted and unscored")
    ap.add_argument("--threads", type=int, default=2)
    ap.add_argument("--lock", help="a lock file to hold only while the engine searches (the box's .heavy.lock)")
    args = ap.parse_args()
    score = Scorer(args.cached, args.threads, args.lock)
    try:
        illegal, claims = read(opening(args.opening), score)
    finally:
        score.quit()
    allow = verify_prose.allowed(args.opening)
    excused = [row for row in illegal if any(a["where"] == row[0] and a["claim"] == row[1] for a in allow)]
    illegal = [row for row in illegal if row not in excused]
    for where, token, sentence in illegal:
        print(f"!! {where}: the line breaks off at {token}, which cannot follow the moves before it\n"
              f"   {sentence[:220]}")
    for row in claims:
        if row["status"] == "ok" and not args.all:
            continue
        ev = "unscored" if row["ev"] is None else f"{row['ev'] / 100:+.2f}"
        end = "" if row["end"] is None or row["end"] == row["ev"] else f", {row['end'] / 100:+.2f} at the end of the line"
        reply = f"; the engine answers {row['reply']}" if row["reply"] else ""
        print(f"{'??' if row['status'] == 'doubt' else '--'} {row['where']}: '{row['says']}' after {row['claim']}: "
              f"{ev} for the claimant (wants {row['want'] / 100:+.2f}){end}{reply}\n   {row['sentence'][:220]}")
    doubted = sum(1 for r in claims if r["status"] == "doubt")
    unscored = sum(1 for r in claims if r["status"] == "unscored")
    print(f"{len(illegal)} broken line(s){f' ({len(excused)} allowed by prose-allow.json)' if excused else ''}; "
          f"{len(claims)} claim(s) to win something along a spelled line, "
          f"{doubted} the engine doubts, {unscored} unscored" + (" (run without --cached)" if unscored else ""))
    raise SystemExit(1 if illegal else 0)


if __name__ == "__main__":
    main()
