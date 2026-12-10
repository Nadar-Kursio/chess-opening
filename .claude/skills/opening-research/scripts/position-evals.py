#!/usr/bin/env python3
"""Score every position one opening reaches, for the eval bar under the board.

    .venv/bin/python3 .claude/skills/opening-research/scripts/position-evals.py ruylopez

Writes src/content/evals/<opening>.json, which the build reads and hangs off each
ply it emits. Nothing here runs during a build: this is an hour or two of engine
time and the build takes half a second.

WHAT IT SCORES

Every distinct position the opening reaches, from all the places a board appears
on the page -- the variations, the deep dive, the continuation of every authored
deviation, the model games and the generated sidelines. One number per position, at one depth, so the bar
means the same thing wherever the reader sees it. A page that scored the main
line at depth 20 and a deviation at depth 14 would be inviting a comparison
between two numbers that cannot be compared.

The move-by-move swing is not stored: it is the difference between consecutive
positions, and storing a derived number is how the two of them come to disagree.

KEYED BY POSITION

EPD, like the build's branches and personal notes -- castling rights and the
en-passant square, no move counters. A transposition is the same position and
gets the same score without being searched twice, which is most of why 841
positions come out of 1,038 plies.

RESUMING, AND REGENERATING

Every search is cached under --cache, keyed by position and depth, so a re-run
after a content edit only pays for the positions that are new. Re-run this
whenever a line, a deviation or a game changes: the build warns about positions
it has no score for, and that warning is the only thing that will tell you.
A re-run that changes no score leaves the file as it was, `generated` date and
all, so regenerating an untouched course leaves `git status` clean.

THE NODE CAP

Depth 20 takes a second or two in an opening and half an hour in some lopsided
positions. --nodes (60 million, about 40 s on this box) stops a search that runs
past it; the score is the one the engine had reached, and the file records that
depth beside it ("d": 17), which the build counts. A node count, not a time, so
whether a search is stopped does not depend on how busy the box is. A stopped
search is cached under its own key (`<epd>|20|cap`), never as a depth-20 answer:
`--nodes 0` searches it to depth 20 and replaces it. Every score already in the
cache is used as it is, so the cap changes nothing already in a file. Its default is
SEARCH_NODES when set, the variable sidelines.py, exits.py and trap-scan.py read, so
generate.py --nodes sets one cap for every engine step.
"""
import argparse
import fcntl
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chess                                            # noqa: E402
import chess.engine                                     # noqa: E402
import time                                             # noqa: E402
from _engine import ROOT, engine_path                   # noqa: E402

MATE = 10000


def positions(op, skip):
    """Every position this opening puts on a board, in the order it reaches them.

    A list of (epd, where) rather than a set, so the report can name the first
    place a position turned up. Deduplicated by the caller.

    `skip` names model games to leave out. A game is all-or-nothing -- half a
    scored game is a bar that vanishes at move fifteen, which reads as a bug --
    so a skipped one is recorded in the file and the build leaves it alone.
    Worth skipping when a game runs deep into an endgame: those positions cost
    minutes each to search and the bar says least there, because by then the
    reader can see who is winning.
    """
    out = []

    def walk(board, sans, where):
        for i, san in enumerate(sans, 1):
            try:
                board.push_san(san)
            except Exception as e:
                raise SystemExit(f"{where} ply {i} '{san}': {e}")
            out.append((board.epd(), where))

    out.append((chess.Board().epd(), "the starting position"))
    for line in op["lines"] + [op["deep"]]:
        walk(chess.Board(), line["moves"].split(), f"line '{line['name']}'")

    for prefix, entries in (op.get("branches") or {}).items():
        base = chess.Board()
        for san in prefix.split():
            base.push_san(san)
        for br in entries:
            walk(base.copy(), [br["san"]] + br.get("line", "").split(),
                 f"deviation '{br['san']}' after {prefix}")

    for game in op.get("games") or []:
        if game["id"] in skip:
            continue
        walk(chess.Board(), game["moves"].split(), f"game '{game['id']}'")

    sidelines = os.path.join(ROOT, "src", "content", "sidelines", f"{op['id']}.json")
    if os.path.exists(sidelines):
        with open(sidelines, encoding="utf-8") as f:
            for item in json.load(f)["sidelines"]:
                if item.get("line"):
                    walk(chess.Board(), (item["moves"] + " " + item["reply"] + " " + item["line"]).split(),
                         f"sideline '{item['slug']}'")
    return out


def score(eng, board, depth, cache, nodes=None):
    """One position, in centipawns from White's point of view.

    MultiPV stays at one. The bar answers "how does this position stand", and
    every reply to it having its own number is a different feature at ten times
    the cost -- which is the shape this file replaced.
    """
    key = f"{board.epd()}|{depth}"
    if key in cache:
        return cache[key]
    if nodes and f"{key}|cap" in cache:
        return cache[f"{key}|cap"]
    info = eng.analyse(board, chess.engine.Limit(depth=depth, nodes=nodes))
    white = info["score"].white()
    out = {"v": white.score(mate_score=MATE)}
    if white.mate() is not None:
        out["n"] = white.mate()
    if info.get("depth", depth) < depth and white.mate() is None:
        out["d"] = info["depth"]
        key += "|cap"
    cache[key] = out
    return out


def write(path, payload, scores):
    """One position per line, so a regenerated file has a readable diff.

    json.dump would either put 841 positions on one line or expand every score
    object across four. This file is regenerated whenever the content moves, and
    a diff nobody can read is a diff nobody checks.
    """
    body = ",\n".join(f"    {json.dumps(epd)}: {json.dumps(scores[epd], separators=(',', ':'))}"
                      for epd in sorted(scores))
    head = ",\n".join(f"  {json.dumps(k)}: {json.dumps(v)}" for k, v in payload.items())
    with open(path, "w", encoding="utf-8") as f:
        f.write("{\n" + head + ",\n  \"scores\": {\n" + body + "\n  }\n}\n")


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("opening", help="the opening id, e.g. ruylopez")
    ap.add_argument("--depth", type=int, default=20)
    ap.add_argument("--skip", default="",
                    help="model game ids to leave unscored, comma-separated — "
                         "for games that run deep into an endgame")
    ap.add_argument("--threads", type=int, default=3)
    ap.add_argument("--nodes", type=int, default=int(os.environ.get("SEARCH_NODES", "60000000")),
                    help="nodes a search may take before its score is taken at the depth reached (default "
                    "SEARCH_NODES, as the other engine steps, else 60 million; 0: no cap, and stopped searches "
                    "are done again in full)")
    ap.add_argument("--cache", default=os.path.join(ROOT, ".engine", "eval-cache.json"))
    ap.add_argument("--lock", help="a lock file to take before the first search the cache cannot answer")
    args = ap.parse_args()

    from importlib import import_module
    op = import_module(f"content.openings.{args.opening}").OPENING

    skip = [s for s in args.skip.split(",") if s]
    known = {g["id"] for g in op.get("games") or []}
    for s in skip:
        if s not in known:
            raise SystemExit(f"--skip names '{s}', which is not a game of {args.opening}")
    wanted = positions(op, skip)
    order, first = [], {}
    for epd, where in wanted:
        if epd not in first:
            first[epd] = where
            order.append(epd)
    print(f"{len(wanted)} plies, {len(order)} distinct positions", flush=True)

    cache = {}
    if os.path.exists(args.cache):
        with open(args.cache, encoding="utf-8") as f:
            cache = json.load(f)

    def flush():
        os.makedirs(os.path.dirname(args.cache), exist_ok=True)
        with open(f"{args.cache}.{os.getpid()}.tmp", "w", encoding="utf-8") as f:
            json.dump(cache, f)
        os.replace(f"{args.cache}.{os.getpid()}.tmp", args.cache)

    eng = chess.engine.SimpleEngine.popen_uci(engine_path())
    eng.configure({"Threads": args.threads, "Hash": 1024})
    # Read before the engine is shut down, not after: the file is written outside
    # the try/finally that quits it, and eng.id raises once it is gone.
    engine_name = eng.id.get("name", "Stockfish")
    started = time.time()
    scores = {}
    lock = None
    try:
        for i, epd in enumerate(order, 1):
            began = time.time()
            hit = f"{epd}|{args.depth}" in cache or (args.nodes and f"{epd}|{args.depth}|cap" in cache)
            if not hit and args.lock and lock is None:
                lock = open(args.lock, "a")         # the engine lock, only once a search is needed
                fcntl.flock(lock, fcntl.LOCK_EX)
            scores[epd] = score(eng, chess.Board(epd + " 0 1"), args.depth, cache, args.nodes or None)
            if not hit:
                done = time.time() - began
                left = (len(order) - i) * (time.time() - started) / i
                print(f"  [{i:>4}/{len(order)}] {done:>5.1f}s  "
                      f"{scores[epd]['v']:>+6}  {int(left // 60)} min left  "
                      f"{first[epd][:44]}", flush=True)
                # An hour-long run that dies at fifty minutes should cost nothing.
                if i % 20 == 0:
                    flush()
    finally:
        eng.quit()
        flush()
        if lock:
            lock.close()

    out = os.path.join(ROOT, "src", "content", "evals", f"{args.opening}.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    capped = sum(1 for v in scores.values() if "d" in v)
    if os.path.exists(out):
        with open(out, encoding="utf-8") as f:
            old = json.load(f)
        if (old.get("scores"), old.get("engine"), old.get("depth"), old.get("skipped")) == \
                (scores, engine_name, args.depth, skip):
            print(f"\n{os.path.relpath(out, ROOT)} unchanged: {len(scores)} positions, "
                  f"{(time.time() - started) / 60:.0f} min")
            return
    write(out, {"engine": engine_name,
                "depth": args.depth,
                "generated": time.strftime("%Y-%m-%d", time.gmtime()),
                "skipped": skip}, scores)
    print(f"\nwrote {os.path.relpath(out, ROOT)}  {len(scores)} positions, "
          f"{os.path.getsize(out) // 1024} KB, {(time.time() - started) / 60:.0f} min"
          + (f"; {capped} stopped by the node cap short of depth {args.depth}" if capped else ""))


if __name__ == "__main__":
    main()
