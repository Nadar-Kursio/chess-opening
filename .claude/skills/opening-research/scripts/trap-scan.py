#!/usr/bin/env python3
"""Real traps in a course: common club moves that lose a lot, and whether a trap course covers them.

    nice -n 10 .venv/bin/python3 .claude/skills/opening-research/scripts/trap-scan.py london --lock .../.heavy.lock

generate.py runs it as its last step, once the sidelines, the club counts and the exits exist (it
needs the course's deviations, and most of its searches are already in the shared cache by then).

A trap worth a course is a natural move club players really make that the engine says loses
heavily. This finds them in the games, not in a book: every position a club game reaches while
the learner plays the course (and one reply past it), within the first --moves moves and with at
least --min-games club games, has every move chosen by --share % of players (or --games games)
scored, if it could clear the trap-course bar at all: met in --bar % (0.05%) of the course's games,
or chosen in --games (300) club games. That bar is the one a NEW trap must clear to earn a course,
so a move below it is never scored (7,029 moves to score on the Caro-Kann became 2,891); --all
scores every one. A move that costs its player --drop centipawns or more and leaves them --lost
or worse is a candidate, searched again at depth 20 to confirm.

A candidate whose punishment starts by taking a piece nothing defends is tagged `hanging`: that is
a loose piece, not a trap, and a deviation answers it rather than a trap course.

`to set` means the course's opponent makes the mistake and the learner punishes it; `to dodge`
means club players on the learner's side make it, so the course should steer around it. Each
candidate says two things, by position:

  trap course X     a trap course's lines reach the position after the mistake. The build links
                    it to the course on its own (relate_traps in src/build.py).
  NEW               no trap course does. A real trap (these are club games and the engine's
                    numbers), but most are a single mistake the course answers on its own.
                    `NEW, own course` is one that clears the second bar, the one for a course of
                    its own (see the skill's "Trap courses" section): met in --course-bar % (0.5%)
                    of the course's games, or one mistake of a sequence, where the road to it
                    passes another candidate mistake by the same side, or another one's road
                    passes it (a trap that keeps going). When that other mistake is already a
                    trap course's, the row reads `NEW, extends trap course X`: a line for that
                    course, not a new one (the Vienna's 7...Rf8 after viennaqg4's 6...Nf6). The
                    rest are answered in the course: a deviation or a sideline that punishes it.

and what the course itself does there: for a trap to set, whether it answers the mistake and
with the engine's move (`punishes it with 4.Qa4+`) or another (`answers with ..., engine
prefers ...`) or not at all; for one to dodge, the move it plays instead, or `THE COURSE PLAYS
IT`, which is a bug in the course.

Engine searches share .engine/sideline-cache.json with sidelines.py and exits.py. The list of
known traps (from Wikipedia and Wikibooks) is still yours to make; this only adds the ones the
games prove. The report is also written to .engine/trapscan/<id>.txt, which check.py reads.

A scan stopped part way (SIGTERM, as `timeout` sends, or Ctrl-C) still leaves a report: the
candidates of the moves it scored, under a PARTIAL line that says how many of how many. One is
also written every 100 moves, so even a scan killed outright leaves the last of those. A rerun
finishes the rest from the cache.
"""
import argparse
import contextlib
import os
import signal
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chess                                            # noqa: E402
import chess.engine                                     # noqa: E402
from _course import Tree, club_counts, every_opening, move_label, numbered, opening  # noqa: E402
from _engine import ROOT                                # noqa: E402
from sidelines import SEARCH, Search                    # noqa: E402

SCREEN = 16
EVERY = 100         # moves scored between giving up the lock and writing a partial report


class Stopped(Exception):
    """SIGTERM, raised where the scan is so the moves scored so far still make a report."""


def region(tree, counts, moves, min_games):
    """Positions club games reach while the learner plays the course, with how often: {epd: (reach, path)}.

    Off the course by one reply too, because a trap is usually just past where the book ends. Inside
    the prefix every chapter shares only the opening's own move is followed, and reach counts from
    the games that play it, as in sidelines.py: 1...c5 against the Vienna is another opening."""
    found = {}
    opening_moves = tree.opening_moves()

    def visit(board, path, weight):
        epd = board.epd()
        if len(path) >= 2 * moves:
            return
        reach, _ = found.get(epd, (0.0, path))
        found[epd] = (reach + weight, found.get(epd, (0, path))[1])
        club = counts.get(epd)
        total = sum(club.values()) if club else 0
        if epd not in tree or total < min_games:
            return
        if board.turn == tree.side:
            course = tree.learner_moves(epd)
            n = sum(course.values())
            for san, w in course.items():
                b = board.copy()
                b.push_san(san)
                visit(b, path + [san], weight * w / n)
            return
        if epd in opening_moves:
            b = board.copy()
            b.push_san(opening_moves[epd])
            visit(b, path + [opening_moves[epd]], weight)
            return
        for reply, n in club.items():
            b = board.copy()
            b.push_san(reply)
            visit(b, path + [reply], weight * n / total)

    visit(chess.Board(), [], 1.0)
    return found


def trap_positions():
    """Every position each trap course reaches: {epd: [trap ids]}."""
    out = {}
    for op_id in every_opening():
        op = opening(op_id)
        if op["section"] != "traps":
            continue
        for side in {line.get("side", op["orientation"]) for line in op["lines"]}:
            for epd in Tree(op, side).moves:
                out.setdefault(epd, set()).add(op_id)
    return out


def sequences(candidates):
    """{id(candidate): [(the other candidate, its move)]} for mistakes by the same side on one road:
    one past another, which is a trap that keeps going rather than a single slip."""
    made = {c["after"]: c for c in candidates}
    out = {}
    for c in candidates:
        board = chess.Board()
        for san in c["path"]:
            board.push_san(san)
            earlier = made.get(board.epd())
            if earlier is not None and earlier is not c and earlier["mover"] == c["mover"]:
                board_before = chess.Board(earlier["epd"] + " 0 1")
                board_before.fullmove_number = len(earlier["path"]) // 2 + 1
                board_c = chess.Board(c["epd"] + " 0 1")
                board_c.fullmove_number = len(c["path"]) // 2 + 1
                out.setdefault(id(c), []).append((earlier, move_label(board_before, earlier["san"])))
                out.setdefault(id(earlier), []).append((c, move_label(board_c, c["san"])))
    return out


def hanging(after, reply):
    """Whether the punishing reply simply takes a piece (not a pawn) that nothing defends."""
    if reply is None or not after.is_capture(reply) or after.is_en_passant(reply):
        return False
    victim = after.piece_at(reply.to_square)
    return victim.piece_type != chess.PAWN and not after.attackers(victim.color, reply.to_square)


def report(candidates, tree, traps, args, cut=False):
    """The report's lines on the candidates found so far, from CANDIDATES to the trap courses reached.

    `cut`, for a scan stopped part way: its summary line starts `PARTIAL`, so a check.py from before
    partial reports reads it as an old report to rerun, never as a finished one."""
    lines = []
    say = lines.append
    sequence = sequences(candidates)
    learner = tree.side
    own, unanswered, extends = [], 0, 0
    say(f"\nCANDIDATES: club moves that cost {args.drop}cp+ (depth {SEARCH}), most often met first\n")
    for c in sorted(candidates, key=lambda c: -c["reach"] * c["n"] / c["total"]):
        board = chess.Board(c["epd"] + " 0 1")
        board.fullmove_number = len(c["path"]) // 2 + 1
        role = "to set  " if c["mover"] != learner else "to dodge"
        covered = sorted(traps.get(c["after"], ()))
        met = 100 * c["reach"] * c["n"] / c["total"]
        status = f"trap course {', '.join(covered)}" if covered else "hanging" if c["hanging"] else "NEW"
        partners = sequence.get(id(c), [])
        extended = sorted({t for other, _ in partners for t in traps.get(other["after"], ())})
        if status == "NEW" and extended:
            status += f", extends trap course {', '.join(extended)}"
            extends += 1
        elif status == "NEW" and (met >= args.course_bar or partners):
            status += (f", own course: {met:.2f}% of games" if met >= args.course_bar else
                       f", own course: a sequence with {', '.join(label for _, label in partners)}")
            own.append(c)
        if c["mover"] != learner:
            after = board.copy()
            after.push_san(c["san"])
            answers = tree.learner_moves(c["after"])
            if not answers:
                course = "the course has no answer"
            elif c["reply"] in answers:
                course = f"the course punishes it with {move_label(after, c['reply'])}"
            else:
                course = (f"the course answers with {', '.join(move_label(after, m) for m in answers)}, "
                          f"the engine prefers {move_label(after, c['reply'])}")
            unanswered += status == "NEW" and c["reply"] not in answers
            punished = c["reply"] in answers
        else:
            plays = tree.learner_moves(c["epd"])
            course = ("THE COURSE PLAYS IT" if c["san"] in plays else
                      f"the course plays {', '.join(move_label(board, m) for m in plays)}" if plays else
                      "the course never gets here")
            punished = bool(plays) and c["san"] not in plays
        c["punished"] = punished
        status += f"; {course}"
        say(f"  {role} {move_label(board, c['san']):<10} {100 * c['n'] / c['total']:>5.1f}% of {c['total']:>6} games, "
            f"met in {100 * c['reach'] * c['n'] / c['total']:.2f}% of course games  "
            f"costs {c['drop'] / 100:.1f}  [{status}]")
        say(f"           after {numbered(c['path']) or 'the start'}; punished by {c['punish']}")
    if not candidates:
        say("  none")
    new = sum(1 for c in candidates if not traps.get(c["after"]) and not c["hanging"])
    say(f"\n{'PARTIAL ' if cut else ''}{new} NEW, {len(own)} of them clear the own-course bar "
        f"(met in {args.course_bar:g}%+ of the course's games, or one of a sequence), "
        f"{sum(1 for c in own if not c['punished'])} of those not punished by the course yet; "
        f"{extends} extend a trap course; {unanswered} of the rest the course does not punish with the engine's move")

    say("\nTRAP COURSES THIS COURSE REACHES (by position, deepest shared ply):")
    reached = {}
    for epd in tree.moves:
        for trap in traps.get(epd, ()):
            reached[trap] = max(reached.get(trap, 0), len(tree.path.get(epd, [])))
    from build import TRAP_REACH
    for trap, depth in sorted(reached.items(), key=lambda kv: -kv[1]):
        say(f"  {trap:<20} {depth} plies{'  (linked by the build)' if depth >= TRAP_REACH else ''}")
    return lines


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("opening")
    ap.add_argument("--moves", type=int, default=8, help="scan the first N moves")
    ap.add_argument("--min-games", type=int, default=200, help="club games a position needs to be scanned")
    ap.add_argument("--share", type=float, default=3, help="score moves chosen this often (%%)...")
    ap.add_argument("--games", type=int, default=300, help="...or in this many games")
    ap.add_argument("--bar", type=float, default=0.05, help="score only moves met in this share (%%) of the "
                    "course's games, or chosen in --games games: the bar a NEW trap must clear")
    ap.add_argument("--course-bar", type=float, default=0.5, help="a NEW trap met in this share (%%) of the "
                    "course's games, or one of a sequence of candidates, is one for a trap course of its own")
    ap.add_argument("--all", action="store_true", help="score every move --share picks, whatever its reach")
    ap.add_argument("--drop", type=int, default=200, help="centipawns a move must cost its player")
    ap.add_argument("--lost", type=int, default=150, help="...leaving them at least this far behind")
    ap.add_argument("--threads", type=int, default=1)
    ap.add_argument("--lock", help="a lock file to hold while the engine searches, given up every 100 moves and "
                    "before any Lichess request")
    args = ap.parse_args()

    op = opening(args.opening)
    tree = Tree(op)
    counts, source = club_counts(args.opening, "design")
    found = region(tree, counts, args.moves, args.min_games)
    traps = trap_positions()
    jobs, below = [], 0
    for epd, (reach, path) in found.items():
        club = counts.get(epd)
        total = sum(club.values()) if club else 0
        if total < args.min_games:
            continue
        for san, n in club.items():
            if not (100 * n / total >= args.share or n >= args.games):
                continue
            if not args.all and 100 * reach * n / total < args.bar and n < args.games:
                below += 1
                continue
            jobs.append((epd, path, reach, san, n, total))
    started = time.time()
    header = (f"{op['name']}: {len(found)} positions in the first {args.moves} moves, "
              f"{len(jobs)} club moves to score ({source})"
              + (f"; {below} more below the trap-course bar left out (--all scores them)" if below else ""))
    print(header, flush=True)

    # The lock is taken only for searches the cache cannot answer, and given up every 100 moves so
    # a short engine job elsewhere on the box gets in between (Search.hold, Search.release).
    search = Search(args.threads, args.lock)
    candidates = []
    scored = 0

    def partial(why):
        write(args.opening, [header, f"\nPARTIAL: {why} after {scored} of {len(jobs)} club moves scored, "
                             f"{int(time.time() - started) // 60} min in. The candidates below are from those "
                             f"moves only; a rerun scores the rest and reuses every search made."]
              + report(candidates, tree, traps, args, cut=True))

    signal.signal(signal.SIGTERM, stop)
    try:
        for i, (epd, path, reach, san, n, total) in enumerate(jobs, 1):
            scored = i - 1
            board = chess.Board(epd + " 0 1")
            board.fullmove_number = len(path) // 2 + 1
            sign = 1 if board.turn == chess.WHITE else -1
            after = board.copy()
            after.push_san(san)
            if after.is_game_over():
                continue
            for depth in (SCREEN, SEARCH):
                best = search.score(board, depth)[0]
                ev, pv = search.score(after, depth)
                drop = sign * (best - ev)
                if drop < args.drop or -sign * ev < args.lost:
                    break
            else:
                candidates.append({"epd": epd, "path": path, "reach": reach, "san": san, "n": n, "total": total,
                                   "best": best, "ev": ev, "drop": drop,
                                   "hanging": hanging(after, pv[0] if pv else None),
                                   "punish": after.variation_san(pv[:5]),
                                   "reply": after.san(pv[0]) if pv else None,
                                   "after": after.epd(), "mover": board.turn})
            scored = i
            if i % EVERY == 0:
                search.release()
                print(f"  {i}/{len(jobs)} scored, {len(candidates)} candidates", flush=True)
                partial("written mid-scan (if no scan is running now, it was killed)")
    except (Stopped, KeyboardInterrupt) as stopped:
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        signal.signal(signal.SIGINT, signal.SIG_IGN)
        why = str(stopped) or "SIGINT"
        partial(f"stopped by {why}")
        print(f"stopped by {why} after {scored} of {len(jobs)} club moves scored: partial report in "
              f".engine/trapscan/{args.opening}.txt", file=sys.stderr, flush=True)
        raise SystemExit(128 + getattr(signal, why))
    finally:
        signal.signal(signal.SIGTERM, signal.SIG_IGN)
        # `timeout`, `kill -- -<pid>` and Ctrl-C signal the whole process group, Stockfish included,
        # so on a stop the engine is usually dead already.
        with contextlib.suppress(chess.engine.EngineError):
            search.quit()
        search.release()

    lines = report(candidates, tree, traps, args) + [f"\n{int(time.time() - started) // 60} min"]
    for line in lines:
        print(line, flush=True)
    write(args.opening, [header] + lines)


def write(op_id, lines):
    folder = os.path.join(ROOT, ".engine", "trapscan")
    os.makedirs(folder, exist_ok=True)
    path = os.path.join(folder, f"{op_id}.txt")
    tmp = f"{path}.{os.getpid()}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write("\n".join(lines) + "\n")
    os.replace(tmp, path)


def stop(signum, frame):
    raise Stopped(signal.Signals(signum).name)


if __name__ == "__main__":
    main()
