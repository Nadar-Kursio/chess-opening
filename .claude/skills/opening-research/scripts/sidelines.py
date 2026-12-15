#!/usr/bin/env python3
"""Find where club players leave a course's chapters, and what the learner should do then.

    .venv/bin/python3 .claude/skills/opening-research/scripts/sidelines.py london

Club counts come from the Lichess explorer (_course.club_counts: a token in
~/.config/lichess-token, answers cached under .engine/lichess/). Writes
src/content/sidelines/<opening>.json, which the build reads. Generated: never
edit it, re-run this.

THE ONE QUESTION

A system opening is mostly the same moves against anything, so the useful thing
to know about a reply is whether the move the learner would play on autopilot
(the chapter's next move) still holds up:

  keep     it does. Nothing new to learn.
  answer   it costs at least INACCURACY. There is a move to learn.
  dodge    it costs at least TRAP. The natural move walks into something.
  set      the reply itself costs the opponent at least MISTAKE and leaves the
           learner clearly better. A mistake club players really make.
  chapter  the reply reaches a position another chapter already teaches.

The bands are marks.py's, so this and the move icons can't disagree. One move is
checked, at depth 20, which is what catches a tactic like 2...h5 3.e3 e5; it does
not replay the setup any further than that.

GROWING PAST THE EXITS

Then it closes the gaps coverage.py lists: every reply chosen by --share % of the
club games at a position --reach % of them get to, within the opponent's first
--moves moves, that reaches no position the course teaches. That includes replies
inside the sidelines it has just made, so it goes round until none is left (or
--rounds). Each becomes a sideline judged the same way, its autopilot move being the
one the learner plays against the course's expected reply. --no-grow skips it.
A slug is a learner's progress key, so it stays with its position for good. A sideline the
committed file already has, matched by the position it leaves from and the reply (whatever the
move order), keeps its slug; a slug whose position is gone goes to `retired`, with that position,
and no other position is ever given it.

Lines come from the authored branch when there is one. Otherwise the learner's moves
are Stockfish's best and the opponent's are what club players play (club_reply: the top
club move when a quarter of players choose it, else a common move within an inaccuracy
of the best, else the engine's). Ranking needs nothing else: `coverage` is
every club reply in the first MOVES opponent moves, weighted by how often the
game gets there when the learner plays the course, and credited to the chapter or
sideline that teaches it, so what a learner has studied just adds up.
"""
import argparse
import fcntl
import json
import os
import re
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import chess                                            # noqa: E402
import chess.engine                                     # noqa: E402
from _engine import ROOT, engine_path, save_cache       # noqa: E402
from engine.marks import INACCURACY                     # noqa: E402
from _course import THIN, Tree, club_counts, club_header, move_label  # noqa: E402
from coverage import analyse                            # noqa: E402

MATE = 10000
MOVES = 5           # opponent moves per chapter on the page
COMMON = 0.03       # share of the position's games
ENOUGH = 25         # games, below which a percentage is noise
PLENTY = 0.015      # of the course's games: a reply that matters however small its share of a huge position
SET_SHARE = 0.01    # a one-off blunder isn't a trap to set
RARE_ENOUGH = 20    # games for a rare reply that might still be a trap
TRAP = 150
MISTAKE = 100
CLEARLY = 100
SEARCH = 20
SCREEN = 14
LEARNER_MOVES = 3
# How far below the engine's best a club move may be and still be the reply a lesson expects.
CLUB_SLACK = INACCURACY  # "holds up" means what the move marks mean by it
CLUB_TRIES = 3      # most common club moves tried at a position, most common first
WALK_REACH = 0.001  # the walk past the chapters stops where fewer of the course's games than this go
CLUB_COMMON = 0.25  # a top move this share of club players choose is expected whatever it costs
NODES = int(os.environ.get("SEARCH_NODES", "60000000"))  # 0: no cap


class Search:
    """Stockfish, with every answer kept in .engine/sideline-cache.json so a re-run is cheap.

    `lock`, a lock file (generate.py passes the box's .heavy.lock), is taken only around a search
    the cache cannot answer, and let go before any Lichess request (_lichess.BEFORE_NETWORK): the
    engine lock is never held while the explorer is the bottleneck, which kept every engine job
    on the box waiting behind a throttled sidelines run. `release()` lets a long run give way.

    A search stops at depth `depth` or after NODES nodes, whichever comes first (about 40 s on
    this box): a position five pawns up can take half an hour to reach depth 20, and its band
    does not change past depth 14. One stopped short is cached under its own key, `...|cap`,
    with the depth it reached, so it never stands in for a full depth-20 answer.
    """

    def __init__(self, threads, lock=None):
        self.eng = chess.engine.SimpleEngine.popen_uci(engine_path())
        self.eng.configure({"Threads": threads, "Hash": 512})
        self.name = self.eng.id.get("name", "Stockfish")
        self.path = os.path.join(ROOT, ".engine", "sideline-cache.json")
        self.cache = {}
        self.lock_path, self.lock = lock, None
        self.capped = 0
        if os.path.exists(self.path):
            with open(self.path, encoding="utf-8") as f:
                self.cache = json.load(f)
        if lock:
            import _lichess
            _lichess.BEFORE_NETWORK.append(self.release)

    def hold(self):
        if self.lock_path and self.lock is None:
            self.lock = open(self.lock_path, "a")
            fcntl.flock(self.lock, fcntl.LOCK_EX)

    def release(self):
        if self.lock is not None:
            self.lock.close()
            self.lock = None

    def score(self, board, depth=SEARCH, move=None):
        """White's score, and the principal variation."""
        key = f"{board.epd()}|{depth}|{move.uci() if move else ''}"
        if key not in self.cache and f"{key}|cap" not in self.cache:
            self.hold()
            limit = chess.engine.Limit(depth=depth, nodes=NODES or None)
            info = self.eng.analyse(board, limit, root_moves=[move] if move else None)
            answer = [info["score"].white().score(mate_score=MATE), [m.uci() for m in info.get("pv", [])]]
            if info.get("depth", depth) < depth and info["score"].white().mate() is None:
                key += "|cap"
                answer.append(info["depth"])
                self.capped += 1
            self.cache[key] = answer
            save_cache(self.path, self.cache)
        ev, pv = self.cache[key if key in self.cache else f"{key}|cap"][:2]
        return ev, [chess.Move.from_uci(m) for m in pv]

    def quit(self):
        self.eng.quit()
        self.release()


def play(moves):
    board = chess.Board()
    for san in moves:
        board.push_san(san)
    return board


def line_from_pv(board, pv):
    """SAN from a principal variation, cut to end on the learner's move, at most three of them."""
    learner = board.turn
    sans, seen = [], 0
    b = board.copy()
    for move in pv[:LEARNER_MOVES * 2 - 1]:
        sans.append(b.san(move))
        seen += b.turn == learner
        b.push(move)
    while sans and len(sans) % 2 == 0:
        sans.pop()
    return sans


def slug_for(board_before, reply, taken):
    number = board_before.fullmove_number
    clean = re.sub(r"[^a-z0-9]+", "", reply.lower())
    slug = base = f"leaves-{number}-{clean}"
    n = 2
    while slug in taken:
        slug, n = f"{base}-{n}", n + 1
    taken.add(slug)
    return slug


def given(old):
    """Every slug the committed file gave, live sidelines first, then the retired ones."""
    return (old or {}).get("sidelines", []) + (old or {}).get("retired", [])


class Slugs:
    """A build's slugs, kept to the committed file `old`: a position (the board the reply is played
    on, and the reply) the file has a slug for gets it back, live first, else a new one no file
    has used. Keyed by the position and not the moves, because the file stores the course's own
    road to a sideline (`on_roads`) while a build finds it by whichever road it walks first."""

    def __init__(self, old):
        self.old = old
        self.known = {}
        for r in given(old):
            self.known.setdefault((play(r["moves"].split()).epd(), r["reply"]), []).append(r["slug"])
        # Every slug the file holds, retired ones too, so none is ever handed to another position.
        self.taken = {r["slug"] for r in given(old)}
        self.used = set()

    def of(self, item, before):
        kept = [slug for slug in self.known.get((before.epd(), item["reply"]), []) if slug not in self.used]
        slug = kept[0] if kept else slug_for(before, item["reply"], self.taken)
        self.used.add(slug)
        return slug

    def retired(self, items):
        """Every slug the file gave that `items` leave unused, with the position it named, in
        `given` order: one live until now comes before those retired earlier, so a position that
        holds both and comes back later gets the one learners last had."""
        used = {it["slug"] for it in items}
        gone = {}
        for r in given(self.old):
            if r["slug"] not in used:
                gone.setdefault(r["slug"], {"slug": r["slug"], "moves": r["moves"], "reply": r["reply"]})
        return list(gone.values())


def on_roads(items, roads):
    """Store each sideline on the course's own road (`roads`: position -> SAN list) to the position
    it leaves from, wherever the course reaches it."""
    for item in items:
        road = roads.get(play(item["moves"].split()).epd())
        if road is not None:
            item["moves"] = " ".join(road)


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("opening")
    ap.add_argument("--threads", type=int, default=2)
    ap.add_argument("--no-grow", dest="grow", action="store_false", help="only the chapters' own exits")
    ap.add_argument("--moves", type=int, default=6, help="grow: the opponent's first N moves")
    ap.add_argument("--share", type=float, default=5, help="grow: replies chosen this often (%%)")
    ap.add_argument("--reach", type=float, default=0.25, help="grow: at positions this share (%%) of games reach")
    ap.add_argument("--rounds", type=int, default=6, help="grow: at most this many passes")
    ap.add_argument("--lock", help="a lock file to hold only while the engine searches (generate.py passes the box's)")
    args = ap.parse_args()

    from importlib import import_module
    op = import_module(f"content.openings.{args.opening}").OPENING
    design, _ = club_counts(args.opening, "design")
    positions = design
    club = club_header(args.opening, design)
    learner = chess.WHITE if op["orientation"] == "white" else chess.BLACK
    sign = 1 if learner == chess.WHITE else -1

    chapters = op["lines"]
    every_line = chapters + ([op["deep"]] if op.get("deep") else [])
    owner = {}          # position -> the chapter that teaches it
    course_move = {}    # position -> the learner's move there
    for line in every_line:
        board = chess.Board()
        owner.setdefault(board.epd(), line["slug"])
        for san in line["moves"].split():
            if board.turn == learner:
                course_move.setdefault(board.epd(), san)
            board.push_san(san)
            owner.setdefault(board.epd(), line["slug"])

    authored = {}       # (position, reply) -> branch
    studied_moves = {}  # position -> learner moves any authored branch plays there
    for prefix, entries in (op.get("branches") or {}).items():
        base = play(prefix.split())
        for br in entries:
            authored[(base.epd(), br["san"])] = br
            b = base.copy()
            for san in [br["san"]] + br.get("line", "").split():
                if b.turn == learner:
                    studied_moves.setdefault(b.epd(), set()).add(san)
                b.push_san(san)

    out = os.path.join(ROOT, "src", "content", "sidelines", f"{args.opening}.json")
    old = None
    if os.path.exists(out):
        with open(out, encoding="utf-8") as f:
            old = json.load(f)
    slugs = Slugs(old)

    search = Search(args.threads, args.lock)
    items, moments, seen = [], [], set()

    def club_reply(board):
        """The opponent's move a lesson should expect, with 20+ club games here: the top club
        move if a quarter of players choose it, whatever it costs them (a common mistake is the
        thing to teach: the learner's next move is the engine's best, which punishes it), else the
        most common of the top CLUB_TRIES that the engine rates within CLUB_SLACK of its best,
        else the engine's best."""
        best_ev, pv = search.score(board, SEARCH)
        if not pv:
            return None
        counts = design.get(board.epd())
        if counts and sum(counts.values()) >= THIN:
            mover = 1 if board.turn == chess.WHITE else -1
            total = sum(counts.values())
            top, n = counts.most_common(1)[0]
            if n / total >= CLUB_COMMON:
                return board.parse_san(top)
            for san, n in counts.most_common(CLUB_TRIES):
                move = board.parse_san(san)
                if move == pv[0]:
                    return move
                if mover * (best_ev - search.score(board, SEARCH, move)[0]) <= CLUB_SLACK:
                    return move
        return pv[0]

    def club_line(after, first=None):
        """A sideline's continuation from the learner's move: the engine's best for the learner
        (or `first`), and for the opponent what club players really play when it holds up."""
        sans, b = [], after.copy()
        for k in range(LEARNER_MOVES):
            move = first if k == 0 and first else None
            if move is None:
                pv = search.score(b, SEARCH)[1]
                if not pv:
                    break
                move = pv[0]
            sans.append(b.san(move))
            b.push(move)
            if k == LEARNER_MOVES - 1 or b.is_game_over():
                break
            reply = club_reply(b)
            if reply is None:
                break
            sans.append(b.san(reply))
            b.push(reply)
        while sans and len(sans) % 2 == 0:
            sans.pop()
        return sans

    def build_item(before, moves, reply, count, total, chapter, moment, auto):
        after = before.copy()
        reply_move = after.parse_san(reply)
        after.push(reply_move)
        share = count / total
        common = (share >= COMMON and count >= ENOUGH) or count >= PLENTY * club["games"]
        entry = {"moves": " ".join(moves), "reply": reply, "pct": round(100 * share),
                 "games": count, "at": total, "chapter": chapter, "moment": moment}
        target = owner.get(after.epd())
        if target and chapter is not None:
            return {**entry, "kind": "chapter", "target": target} if common else None

        branch = authored.get((before.epd(), reply))
        auto_move = None
        if auto:
            try:
                auto_move = after.parse_san(auto)
            except ValueError:
                auto_move = None

        def judge(depth):
            best_ev, best_pv = search.score(after, depth)
            auto_ev = search.score(after, depth, auto_move)[0] if auto_move else None
            cost = sign * (best_ev - auto_ev) if auto_ev is not None else None
            their_cost = sign * (best_ev - search.score(before, depth)[0])
            if their_cost >= MISTAKE and sign * best_ev >= CLEARLY:
                kind = "set"
            elif cost is None:
                kind = "answer"
            elif cost >= TRAP:
                # Taking back after a capture is an answer: nothing was hidden.
                kind = "answer" if before.is_capture(reply_move) else "dodge"
            elif cost >= INACCURACY:
                kind = "answer"
            else:
                kind = "keep"
            return kind, best_ev, best_pv, auto_ev

        # Rare replies only earn a place by being dangerous, or a mistake people really make.
        def earns_a_place(kind):
            return common or kind == "dodge" or (kind == "set" and share >= SET_SHARE)

        if not common and not branch and not earns_a_place(judge(SCREEN)[0]):
            return None
        kind, best_ev, best_pv, auto_ev = judge(SEARCH)
        if not earns_a_place(kind):
            return None

        if branch and branch.get("line"):
            line = branch["line"].split()
        elif kind == "keep" and auto_move:
            line = club_line(after, auto_move)
        else:
            line = club_line(after)
        if not line:
            return None
        best_san = after.san(best_pv[0]) if best_pv else None
        return {**entry, "kind": kind, "auto": auto if auto_move else None, "autoEv": auto_ev,
                "best": best_san, "bestEv": best_ev, "line": " ".join(line), "authored": bool(branch)}

    def add(item, before):
        if item:
            item["slug"] = slugs.of(item, before)
            items.append(item)
            print(f"  {item['kind']:8} {before.fullmove_number}...{item['reply']:7} {item['pct']:>3}% "
                  f"n={item['games']:<6} auto {item.get('auto')} {item.get('autoEv')} "
                  f"best {item.get('best')} {item.get('bestEv')}", flush=True)

    # Positions every chapter passes through belong to none of them: a reply there leaves before
    # the chapters part, and is filed under "before the chapters" (chapter None).
    shared = {chess.Board().epd()}
    prefix = []         # the moves every chapter shares
    board = chess.Board()
    for i in range(min(len(line["moves"].split()) for line in chapters)):
        sans = {line["moves"].split()[i] for line in chapters}
        if len(sans) > 1:
            break
        prefix.append(sans.pop())
        board.push_san(prefix[-1])
        shared.add(board.epd())
    # A Black course answers one first move, the one its chapters start with: 1.d4 against the
    # Caro-Kann is another opening, not a way of leaving this one. The same holds for any opponent
    # move inside the prefix every chapter shares: in the Vienna (1.e4 e5 2.Nc3 in every chapter)
    # 1...c5 is the Sicilian, not a way of leaving. Only the opponent's moves after that prefix, or
    # where the chapters part, are exits.
    first = {line["moves"].split()[0] for line in chapters} if learner == chess.BLACK else None

    def defining(ply):
        """The move the course is defined by at this ply, or None past the prefix. A Black course's
        first move is left to `first`, as before."""
        if first and ply == 0:
            return None
        return prefix[ply] if ply < len(prefix) else None
    moment_at = {}      # (chapter or None, position) -> moment index
    moment_ply = {}     # (chapter or None, moment index) -> plies played before it
    # Moments run as deep as the grown sidelines look, so every one of them has one.
    depth = max(MOVES, args.moves)

    # The chapters, one opponent move at a time.
    for line in chapters:
        moves = line["moves"].split()
        board = chess.Board()
        asked = 0
        for i, san in enumerate(moves):
            if board.turn != learner and not (first and i == 0) and not defining(i):
                counts = positions.get(board.epd())
                if asked >= depth or not counts:
                    board.push_san(san)
                    continue
                total = sum(counts.values())
                prior = moves[i - 1] if i else ""
                number = board.fullmove_number
                white = f"{number}.{prior}" if learner == chess.WHITE else f"{number}.{san}"
                label = f"{white} {san}" if learner == chess.WHITE else white
                group = None if board.epd() in shared else line["slug"]
                if (group, board.epd()) not in moment_at:
                    index = sum(1 for m in moments if m["chapter"] == group)
                    moment_at[(group, board.epd())] = index
                    moment_ply[(group, index)] = i
                    moments.append({"chapter": group, "index": index, "label": label if group else white,
                                    "leave": 100 - round(100 * sum(n for r, n in counts.items()
                                                                   if r in {l["moves"].split()[i] for l in chapters
                                                                            if l["moves"].split()[:i] == moves[:i]})
                                                             / total)})
                if asked >= MOVES:
                    asked += 1
                    board.push_san(san)
                    continue
                auto = moves[i + 1] if i + 1 < len(moves) else None
                for reply, count in sorted(counts.items(), key=lambda kv: -kv[1]):
                    # A share as well as a count: with a month of games behind a position nearly
                    # every legal move has RARE_ENOUGH of them, and a reply under SET_SHARE is one
                    # a learner will hardly meet, so it isn't worth teaching even as a dodge.
                    if reply == san or count < RARE_ENOUGH or count / total < SET_SHARE:
                        continue
                    result = board.copy()
                    result.push_san(reply)
                    if result.epd() in seen:
                        continue
                    seen.add(result.epd())
                    add(build_item(board, moves[:i], reply, count, total, line["slug"], asked, auto), board)
                asked += 1
            board.push_san(san)

    # The course's own roads, without sidelines: chapters, and the opponent's deviations with their
    # answers. A learner-side branch entry ("playable, but the course plays X") is not one of them.
    course = Tree(op, with_sidelines=False)

    # Off the chapters: mistakes players make after sidelines the course knows about. The walk also
    # follows the learner's own alternatives, because one can transpose back into the course (the
    # London's 2.Bf4 in the Jobava); a mistake found past one is kept only where the course's own
    # roads reach the position too. Anywhere else it would grow a sideline the learner can only
    # reach by leaving the repertoire, which nothing in the trainer teaches.
    def walk(board, moves, depth, reach=1.0, strayed=False):
        epd = board.epd()
        strayed = strayed and epd not in course
        if reach < WALK_REACH:
            return
        counts = positions.get(epd)
        if not counts or depth > MOVES:
            return
        total = sum(counts.values())
        if total < ENOUGH * 4:
            return
        if board.turn == learner:
            for san, count in counts.items():
                if san in studied_moves.get(epd, ()) or san == course_move.get(epd):
                    b = board.copy()
                    b.push_san(san)
                    walk(b, moves + [san], depth, reach, strayed or san not in course.learner_moves(epd))
            return
        if defining(len(moves)):
            # Inside the shared prefix the opponent's move is the opening's own, not a choice, and
            # reach is measured from the games that play it.
            reply = defining(len(moves))
            b = board.copy()
            b.push_san(reply)
            walk(b, moves + [reply], depth, reach, strayed)
            return
        for reply, count in sorted(counts.items(), key=lambda kv: -kv[1]):
            # By share as well as count: with a whole month of the explorer behind every
            # position, 25 games is a sliver of a busy one, and following every sliver walks a
            # tree many times the course's size.
            if count < ENOUGH or count / total < COMMON or (first and not moves and reply not in first):
                continue
            b = board.copy()
            b.push_san(reply)
            if b.epd() not in seen and not strayed:
                seen.add(b.epd())
                item = build_item(board, moves, reply, count, total, None, None, course_move.get(epd))
                if item and item["kind"] == "set":
                    add(item, board)
            walk(b, moves + [reply], depth + 1, reach * count / total, strayed)

    walk(chess.Board(), [], 0)

    def placement(moves, reply):
        """Where a sideline sits on the page: the chapter whose own positions (not the ones every
        chapter shares) its road last passes through, and the last of that chapter's moments on
        the way. A position two chapters share belongs to the first that reaches it (`owner`), so
        the London's 1.d4 d5 2.Bf4 replies are all Chapter 1's. A sideline that never reaches a
        chapter's own positions is "before the chapters" (chapter None), filed under the first
        reply that left the shared moves ("1...e5"), so that group has move chips too."""
        board = chess.Board()
        route = [board.epd()]
        for san in moves + [reply]:
            board.push_san(san)
            route.append(board.epd())
        route, after = route[:-1], route
        chapter = next((owner[epd] for epd in reversed(route) if epd not in shared and epd in owner), None)
        if chapter is None:
            i = next(i for i, epd in enumerate(after) if epd not in shared)
            if (None, after[i]) not in moment_at:
                prior = chess.Board(after[i - 1] + " 0 1")
                prior.fullmove_number = (i - 1) // 2 + 1
                san = (moves + [reply])[i - 1]
                counts = positions.get(after[i - 1]) or {}
                index = sum(1 for m in moments if m["chapter"] is None)
                moment_at[(None, after[i])] = index
                moments.append({"chapter": None, "index": index, "label": move_label(prior, san),
                                "leave": round(100 * counts.get(san, 0) / max(1, sum(counts.values())))})
            return None, moment_at[(None, after[i])]
        moment = next((moment_at[(chapter, epd)] for epd in reversed(route) if (chapter, epd) in moment_at), None)
        if moment is None:
            # Reached the chapter by another move order: the chapter's moment at the same move.
            ply = max(i for i, epd in enumerate(route) if owner.get(epd) == chapter and epd not in shared) if chapter else 0
            moment = max((index for (group, _), index in moment_at.items()
                          if group == chapter and moment_ply[(group, index)] <= ply), default=0)
        return chapter, moment

    def autopilot(tree, board):
        """The learner's move after the reply the course expects here."""
        expected = tree.learner_moves(board.epd())
        if not expected:
            return None
        b = board.copy()
        b.push_san(max(expected, key=expected.get))
        mine = tree.learner_moves(b.epd())
        return max(mine, key=mine.get) if mine else None

    if args.grow:
        design, _ = club_counts(args.opening, "design")
        # Not `seen`: the passes above mark replies they judged and let go, and a gap is never one to let go.
        tried = set()
        for rounds in range(1, args.rounds + 1):
            tree = Tree(op, sidelines=items)
            gaps = analyse(tree, design, args.moves, args.share, ENOUGH, args.reach)["gaps"]
            grown = 0
            print(f"grow, round {rounds}: {len(gaps)} gaps", flush=True)
            for gap in gaps:
                before = play(gap["moves"])
                result = before.copy()
                result.push_san(gap["reply"])
                if result.epd() in tried:
                    continue
                tried.add(result.epd())
                seen.add(result.epd())
                item = build_item(before, gap["moves"], gap["reply"], gap["games"], gap["at"],
                                  *placement(gap["moves"], gap["reply"]), autopilot(tree, before))
                if item:
                    add(item, before)
                    grown += 1
            if not grown:
                break

    # A sideline found along one of the learner's own alternative move orders (the London's
    # 2.Bf4 in the Jobava) is stored on the course's own road to the same position whenever the
    # chapters reach it: the trainer walks a sideline's moves, and a step nothing teaches is a
    # dead end in the repertoire explorer.
    on_roads(items, course.path)
    for item in items:
        item["chapter"], item["moment"] = placement(item["moves"].split(), item["reply"])

    # What each chapter and sideline teaches, weighted by how often it comes up.
    sideline_owner = {}
    sideline_move = {}
    for item in items:
        if item["kind"] == "chapter":
            continue
        board = play(item["moves"].split())
        board.push_san(item["reply"])
        sideline_owner.setdefault(board.epd(), item["slug"])
        for san in item["line"].split():
            if board.turn == learner:
                sideline_move.setdefault(board.epd(), san)
            board.push_san(san)
            sideline_owner.setdefault(board.epd(), item["slug"])

    credit = {}
    total_flow = [0.0]

    def flow(board, weight, depth):
        epd = board.epd()
        if board.turn == learner:
            san = course_move.get(epd) or sideline_move.get(epd)
            if not san:
                return
            b = board.copy()
            b.push_san(san)
            flow(b, weight, depth)
            return
        counts = positions.get(epd)
        if not counts or depth >= MOVES:
            return
        if first and depth == 0:
            counts = {r: n for r, n in counts.items() if r in first}
        if defining(board.ply()):
            # The opening's own move: played through, not credited, so the figure is a share of
            # the games after the prefix.
            b = board.copy()
            b.push_san(defining(board.ply()))
            flow(b, weight, depth)
            return
        total = sum(counts.values())
        for reply, count in counts.items():
            b = board.copy()
            b.push_san(reply)
            w = weight * count / total
            total_flow[0] += w
            who = owner.get(b.epd()) or sideline_owner.get(b.epd())
            if who:
                credit[who] = credit.get(who, 0) + w
                flow(b, w, depth + 1)

    flow(chess.Board(), 1.0, 0)
    coverage = {who: round(100 * w / total_flow[0], 2) for who, w in sorted(credit.items())}
    name = search.name
    search.quit()

    os.makedirs(os.path.dirname(out), exist_ok=True)
    items.sort(key=lambda it: (it["kind"] in ("keep", "chapter"), -it["pct"], -it["games"]))
    body = {"engine": name, "depth": SEARCH, "generated": time.strftime("%Y-%m-%d", time.gmtime()),
            "source": club["source"], "scanned": club["scanned"], "games": club["games"],
            "elo": club["elo"], "moments": moments, "coverage": coverage, "sidelines": items,
            "retired": slugs.retired(items)}
    if old is not None:
        # Through JSON both ways, so tuples and lists compare the way they were written.
        if {**old, "generated": None} == json.loads(json.dumps({**body, "generated": None})):
            print(f"{os.path.relpath(out, ROOT)} unchanged: {len(items)} sidelines")
            return
    with open(out, "w", encoding="utf-8") as f:
        json.dump(body, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print(f"wrote {os.path.relpath(out, ROOT)}: {len(items)} sidelines, "
          f"{sum(coverage.values()):.0f}% of club replies taught")


if __name__ == "__main__":
    main()
