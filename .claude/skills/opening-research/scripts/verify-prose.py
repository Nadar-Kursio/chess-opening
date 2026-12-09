#!/usr/bin/env python3
"""Check the arithmetic and the legality of moves cited in authored prose.

    .venv/bin/python3 .claude/skills/opening-research/scripts/verify-prose.py scotch
    … verify-prose.py italian --counts        # also dump counts for claim words

Needs no engine. Two things nothing else in the repo looks at:

MOVES CITED IN PROSE. The build parses `moves` and `line`; a move named in a
`why`, a note or a plan card is never touched. Both of these shipped:

    "Not 6...Nf6, which allows Bg5"   -- Black's own queen was on f6
    "6.Bxc5 wins a piece"             -- White's own knight blocked e3-c5

A numbered move is a claim about a specific position, so it can be checked. Bare
moves are used only to follow a variation the prose is spelling out: "8.Bxd5 Qf6
9.Qg3+" is checked as a sequence, not three claims about the main line.

CLAIM WORDS. "the bishop pair", "an open file", "a queenside majority", "a pawn
up" are the sentences that go wrong, and they go wrong by arithmetic rather than
judgement. `--counts` prints what is actually on the board next to every sentence
that uses one, so the author compares numbers instead of remembering them.

Exits non-zero if a cited move is illegal.

--check asserts the claims that can be settled without a person, prints only the
ones that fail, and exits non-zero on any: moves cited in prose (as above); the
moves a plan's `next` names, played in order from the end of the line; eval phrases
("level", "a quarter of a pawn better", "two pawns better" in an engine sentence)
against the shipped depth-20 scores; material ("a pawn up", "a rook and a pawn up",
"material is level") against the board; "seven pawns each" against the pawn count; "long diagonal" against the bishop's
square; "open file" against the pawns on it; "the knight on f3" against the line;
"Black has scored better" against the line's record. Each is judged against every
position the sentence can mean, so it fails only when none supports it. An intended
exception goes in prose-allow.json beside this script: course id, the `where` it
prints, a piece of the claim, and why.
"""
import argparse
import json
import os
import re
import sys

sys.path.insert(0, __file__.rsplit("/", 1)[0])
import chess                                       # noqa: E402
from _engine import ROOT, numbered, opening        # noqa: E402

SAN = r"(?:O-O-O|O-O|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x?[a-h][1-8](?:=[QRBN])?|[a-h][1-8])"
# A numbered move: the number and the dots say which position it claims to be.
NUMBERED = re.compile(rf"\b(\d{{1,3}})\.(\.\.\.|\.\.)?\s?({SAN})([!?+#]*)")
# A bare move directly after another move, which is how prose spells a variation.
# No \A: it anchors to the start of the string, not to the `pos` given to match().
BARE = re.compile(rf" ({SAN})([!?+#]*)")

# Prose sometimes names a move in order to say it cannot be played, or to name a
# threat that is answered rather than allowed. Both are facts worth stating -- four
# lines in this course turn on one -- so a cue in the SAME SENTENCE as the citation
# excuses it.
#
# Sentence scope is what makes this safe rather than a way of losing findings. A
# whole-text search let "The threat is not mate" one sentence later excuse a move
# that was blocked by White's own knight, and "cannot take" is not a cue at all:
# it describes a bad move, not an impossible one, and that distinction is exactly
# where a real error was hiding.
DELIBERATE = ("legal", "impossible", "threat", "stop", "prevent",
              "does not exist", "unavailable", "no longer available")
# A terminator only ends a sentence after a letter -- "19.Qd3" and "18...h6" are
# full of dots that end nothing.
SENTENCE = re.compile(r"(?<=[a-z)\]])[.!?;:]\s")

CLAIM_WORDS = ("bishop pair", "two bishops", "open file", "open files", "half-open",
               "majority", "a piece for", "a piece up", "pawn up", "pawns up",
               "pawn down", "pawns down", "passed pawn", "passer", "a clean pawn",
               "material is level", "material comes out level")

# A sentence about who covers what is checkable square by square, and it is where
# the errors that survive everything else live: "the bishop on b7 guards g2" (it is
# blocked by Black's own knight -- the guard is the rook on g8), "four attackers on
# f4" (three), "the last square for the bishop" (it had six).
GEOMETRY_WORDS = ("guard", "defend", "attack", "cover", "hits", "hit ", "hold",
                  "protect", "control", "undefended", "unprotected")
SQUARE = re.compile(r"\b([a-h][1-8])\b")
# A sentence about results: --counts prints the line's record beside it, because a course that
# moved from pgnmentor's archive to the masters explorer kept "165 games" and "Black has scored
# better" in prose over a record of 1,446 games with White ahead.
RESULTS = re.compile(r"\b(games|scor\w*|archive|percent)\b|%", re.I)
VALUES = {chess.PAWN: 1, chess.KNIGHT: 3, chess.BISHOP: 3, chess.ROOK: 5, chess.QUEEN: 9}


def board_at(moves, ply):
    """The position after `ply` plies of `moves`, or None if it does not get there."""
    board = chess.Board()
    for i, san in enumerate(moves.split()):
        if i >= ply:
            break
        try:
            board.push_san(san)
        except ValueError:
            return None
    return board if board.ply() == ply else None


def sentence_at(text, pos):
    """The sentence `pos` falls in — the scope a legality cue has to appear in."""
    bounds = [0] + [m.end() for m in SENTENCE.finditer(text)] + [len(text)]
    for start, stop in zip(bounds, bounds[1:]):
        if start <= pos < stop:
            return text[start:stop].strip()
    return text


def cited_moves(text, moves, loose=False, trail=None):
    """Yield (claim, problem, sentence) for every numbered move in `text` that is illegal.

    `moves` may be one sequence or several. `theory` and `progression` belong to
    the whole opening, so they get every line as a candidate and are checked
    `loose`: a citation is reported only when it fails to continue a variation the
    text has already established. A bare "the Traxler 4...Bc5" in a list of names
    is not a claim about any position on the page, and treating it as one reported
    fourteen sound sentences as errors.

    A move number names a position, but prose does not stay on one line: it says
    "the automatic 4.d4 exd4 5.Nxd4?? … if you play 4.d4 the follow-up is 5.O-O",
    doubling back to offer a second fifth move. So this keeps every position the
    text has established at each move number, plus the authored line's own, and
    reports a citation only when it is illegal from all of them. Checking against
    the authored line alone called nine sound sentences wrong.

    `trail`, when given, collects (offset in the text, board) for every position the
    prose reaches, so --check can judge a sentence against the boards it talks about.
    """
    sequences = [moves] if isinstance(moves, str) else list(moves)
    seen = {}               # ply -> boards the text has established there
    chain = None            # ([boards], next_ply) for the variation being spelled out
    end = 0

    def remember(boards, at=0):
        for board in boards:
            seen.setdefault(board.ply(), []).append(board.copy())
            if trail is not None:
                trail.append((at, board.copy()))

    def advance(boards, san):
        """Every board that accepts `san`, plus the reason if none do.

        All of them, deliberately. When several lines reach the same move number
        the first one that happens to accept a move is not necessarily the one the
        sentence is about -- "in the Sämisch, 9.g4" is legal in the Classical too,
        and judging the follow-up from there reported a sound trap as broken.
        """
        out, problem = [], "illegal"
        for board in boards:
            work = board.copy()
            try:
                work.push_san(san)
            except ValueError as e:
                problem = str(e).split(" in ")[0]
                continue
            out.append(work)
        return out[:8], problem

    for m in NUMBERED.finditer(text):
        num, dots, san, _ = m.groups()
        ply = 2 * (int(num) - 1) + (2 if dots else 1)
        continues = bool(chain and chain[1] == ply and m.start() >= end)
        bases = list(chain[0]) if continues else []
        bases += seen.get(ply - 1, [])
        for sequence in sequences:
            if (line := board_at(sequence, ply - 1)) is not None:
                bases.append(line)
        if not bases:
            chain = None
            continue            # nothing reaches that move number; nothing to say
        played, problem = advance(bases, san)
        if not played:
            if not loose or continues:
                yield f"{num}.{'..' if dots else ''}{san}", problem, sentence_at(text, m.start())
            chain = None
            continue
        remember(played, m.start())
        chain, end = (played, ply + 1), m.end()
        # Follow the variation while the prose keeps handing over moves.
        while (nxt := BARE.match(text, end)):
            step, _ = advance(played, nxt.group(1))
            if not step:
                break           # ordinary prose that happens to look like a move
            played = step
            remember(played, nxt.start())
            chain, end = (played, played[0].ply() + 1), nxt.end()


def balance(board):
    """Material from White's point of view, in pawns. 'A piece up' should be 3."""
    return sum(VALUES[p] * (len(board.pieces(p, chess.WHITE)) - len(board.pieces(p, chess.BLACK)))
               for p in VALUES)


def guards(board, text):
    """For each square the text names: who attacks it, and what stands there sees.

    Both directions are needed. Attackers answer "X guards Y"; `sees` answers "the
    bishop on g2 fires down the long diagonal", which is the claim that goes wrong
    most often and which attackers alone cannot check -- the piece doing the
    blocking is usually White's own, and appears nowhere in the sentence, so no row
    is printed for it. A bishop on g2 that `sees: f1,f3,h1,h3` settles it at once.
    """
    out = []
    for name in dict.fromkeys(SQUARE.findall(text)):
        square = chess.parse_square(name)
        w = sorted(chess.square_name(s) for s in board.attackers(chess.WHITE, square))
        b = sorted(chess.square_name(s) for s in board.attackers(chess.BLACK, square))
        piece = board.piece_at(square)
        row = (f"{name}[{piece.symbol() if piece else '-'}] W:{','.join(w) or '-'} "
               f"B:{','.join(b) or '-'}")
        if piece and piece.piece_type != chess.PAWN:
            sees = sorted(chess.square_name(s) for s in board.attacks(square))
            row += f"  sees:{','.join(sees)}"
        out.append(row)
    return out


def position_label(moves, ply):
    """'12.Nbd2' for a text attached to a ply, 'start' otherwise."""
    if not isinstance(moves, str):
        return "opening-wide"
    seq = moves.split()
    return numbered(ply, seq[ply - 1]) if 0 < ply <= len(seq) else "start"


def counts(board):
    """The facts the claim words get wrong, as one line."""
    out = []
    for colour, who in ((chess.WHITE, "W"), (chess.BLACK, "B")):
        pawns = sorted(chess.square_name(s) for s in board.pieces(chess.PAWN, colour))
        wing = {"q": [p for p in pawns if p[0] < "d"], "k": [p for p in pawns if p[0] > "e"]}
        out.append(f"{who}: {len(pawns)}p ({''.join(sorted(p[0] for p in pawns))}) "
                   f"q{len(wing['q'])}/{len(set(p[0] for p in wing['q']))}f "
                   f"k{len(wing['k'])}/{len(set(p[0] for p in wing['k']))}f "
                   f"{len(board.pieces(chess.BISHOP, colour))}B"
                   f"{len(board.pieces(chess.KNIGHT, colour))}N"
                   f"{len(board.pieces(chess.ROOK, colour))}R"
                   f"{len(board.pieces(chess.QUEEN, colour))}Q")
    out.append(f"balance {balance(board):+d}")
    files = []
    for f in range(8):
        w = any(board.piece_at(chess.square(f, r)) == chess.Piece(chess.PAWN, chess.WHITE)
                for r in range(8))
        b = any(board.piece_at(chess.square(f, r)) == chess.Piece(chess.PAWN, chess.BLACK)
                for r in range(8))
        if not w and not b:
            files.append(f"{chr(97 + f)}:open")
        elif not w:
            files.append(f"{chr(97 + f)}:W-half")
        elif not b:
            files.append(f"{chr(97 + f)}:B-half")
    return "  ".join(out) + ("   " + " ".join(files) if files else "   no open files")


def texts(op):
    """Yield (where, moves, ply, text) for every piece of authored prose.

    `theory` and `progression` are checked against line 0's moves from the
    starting position, because they belong to the opening rather than to a ply.
    That is enough: a trap spells its own sequence out from move one, so the
    first citation establishes the variation and the rest follow it. These two
    were unchecked for a long time, and `theory.traps` is nothing *but* move
    sequences -- two false refutations were found hiding there.
    """
    main = [l["moves"] for l in op["lines"]] + ([op["deep"]["moves"]] if op.get("deep") else [])
    theory = op.get("theory") or {}
    none = {}
    for key in ("big_idea", "structure", "who"):
        if theory.get(key):
            yield f"theory.{key}", main, 0, theory[key], none
    for key in ("white_plans", "black_plans", "traps"):
        for n, item in enumerate(theory.get(key) or []):
            yield f"theory.{key}[{n}]", main, 0, item, none
    prog = op.get("progression") or {}
    for key in ("arc", "study", "next"):
        if isinstance(prog.get(key), str):
            yield f"progression.{key}", main, 0, prog[key], none
    for n, stage in enumerate(prog.get("stages") or []):
        for key in ("when", "goal", "drill", "mistake", "ready"):
            if stage.get(key):
                yield f"progression[{n}].{key}", main, 0, stage[key], none
        for m, item in enumerate(stage.get("learn") or []):
            yield f"progression[{n}].learn[{m}]", main, 0, item, none

    for i, line in enumerate(op["lines"] + [op["deep"]]):
        label = f"line {i}" if i < len(op["lines"]) else "deep"
        plies = len(line["moves"].split())
        ctx = {"record": line.get("record"), "side": line.get("side", op["orientation"])}
        yield f"{label} intro", line["moves"], 0, line.get("note", ""), ctx
        for ply, note in sorted(line["notes"].items()):
            yield f"{label} note {ply}", line["moves"], ply, note, ctx
        plan = line.get("plan") or {}
        for key in ("point", "endgame"):
            if plan.get(key):
                yield f"{label} plan {key}", line["moves"], plies, plan[key], {**ctx, "future": key == "endgame"}
        following = {**ctx, "next": True}
        for n, nxt in enumerate(plan.get("next") or []):
            yield f"{label} plan next {n}", line["moves"], plies, nxt, following
    for prefix, entries in (op.get("branches") or {}).items():
        base = len(prefix.split())
        for br in entries:
            seq = " ".join([prefix, br["san"], br.get("line", "")]).split()
            yield (f"branch {prefix.split()[-1]}→{br['san']}", " ".join(seq),
                   base + 1, br.get("why", ""), none)
    for game in op.get("games") or []:
        for ply, note in sorted((game.get("notes") or {}).items()):
            yield f"game {game['id']} note {ply}", game["moves"], ply, note, none


# --check: the claims that can be settled from the board, the shipped evals and the line's
# record, each an assertion that prints only when it fails. Every one is judged against the
# positions the sentence can mean: the position before and after the ply the text hangs off,
# the end of the line, and every position the prose itself spells out up to that sentence.
# A claim fails only when none of them supports it, which is what keeps the noise down: the
# review of #70 found nine mechanical errors by hand that these catch.

PAWN_PARTS = {"a tenth": 10, "a fifth": 20, "a quarter": 25, "a third": 33, "two thirds": 67,
              "three quarters": 75, "half": 50}
PAWNS = {"a pawn and a half": 150, "a full pawn": 100, "a whole pawn": 100, "a pawn": 100,
         "two pawns": 200, "three pawns": 300, "four pawns": 400}
HEDGE = r"(?P<q>about |roughly |around |almost |nearly |just under |just over |over |under |more than |less than )?"
EVAL_PART = re.compile(HEDGE + r"(?P<amt>a tenth|a fifth|a quarter|a third|two thirds|three quarters|half)"
                       r" (?:of )?a pawn (?:better|worse|ahead|behind|to the good)", re.I)
EVAL_WHOLE = re.compile(r"(?<!of )(?<!half )(?<!than )" + HEDGE + r"(?P<amt>a pawn and a half|a full pawn|a whole pawn|a pawn|two pawns|three pawns"
                        r"|four pawns) (?:better|worse)\b", re.I)
EVAL_LEVEL = re.compile(r"\b(?:calls?|rates?|has|puts?|scores?|reads?|sees?|finds?|thinks?)\b[^.;]{0,40}\b(level|equal)\b",
                        re.I)
MATERIAL = re.compile(r"(?:\b(?P<first>a rook|a piece|a knight|a bishop|the exchange|an exchange|a queen) "
                      r"(?P<op>and|for) )?\b(?P<amt>a|one|two|three|an) (?:clean |extra |whole )?"
                      r"(?P<what>pawns?|piece|exchange) (?P<dir>up|down)\b", re.I)
WORTH = {"a rook": 5, "a piece": 3, "a knight": 3, "a bishop": 3, "the exchange": 2, "an exchange": 2, "a queen": 9}
MATERIAL_LEVEL = re.compile(r"\bmaterial (?:is|comes out|stays|ends) (?:level|equal)\b|\b(?:level|equal) material\b",
                            re.I)
NUMBERS = {"one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8}
# The whole count only: "three pawns each on the queenside" is a wing, which --counts prints.
PAWNS_EACH = re.compile(r"\b(one|two|three|four|five|six|seven|eight) pawns? each\b(?!,? (?:on|in)\b)", re.I)
LONG_DIAGONAL = re.compile(r"\blong diagonal", re.I)
BISHOP_AT = re.compile(r"\bbishop on ([a-h][1-8])\b|(?<![\w.])B[a-h1-8]?x?([a-h][1-8])\b")
OPEN_FILE = re.compile(r"(?<![-\w])open ([a-h])-file\b|\b([a-h])-file (?:is|stays|lies) open\b", re.I)
PIECE_ON = re.compile(r"\b(?:the|your|White's|Black's) (knight|bishop|rook|queen|king) on ([a-h][1-8])\b")
SCORED = re.compile(r"\b(White|Black)\b[^.;]{0,40}\bscor(?:ed|es|e|ing)\b[^.;]{0,30}\b(better|worse|more|less)\b")
PIECES = {"knight": chess.KNIGHT, "bishop": chess.BISHOP, "rook": chess.ROOK, "queen": chess.QUEEN, "king": chess.KING}
# Plan `next` items name moves without numbers ("Castle long", "Rb1 and b4"): pieces, castling,
# and pawn moves only when marked with the opponent's dots.
PLAN_MOVE = re.compile(r"(?<![\w.])(\.\.\.)?([KQRBN][a-h]?[1-8]?x?[a-h][1-8](?:=[QRBN])?|O-O(?:-O)?|[a-h]x?[a-h]?[1-8]"
                       r"|castles? long|castles? short|castles?)(?![\w])", re.I)
CASTLE_WORDS = {"castle long": "O-O-O", "castles long": "O-O-O", "castle short": "O-O", "castles short": "O-O"}


def shipped_scores():
    """White's depth-20 score of every position any course ships, by EPD."""
    out = {}
    folder = os.path.join(ROOT, "src", "content", "evals")
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        with open(os.path.join(folder, name), encoding="utf-8") as f:
            out.update({epd: v["v"] for epd, v in json.load(f)["scores"].items()})
    return out


def sentences(text):
    bounds = [0] + [m.end() for m in SENTENCE.finditer(text)] + [len(text)]
    return [(a, b, text[a:b]) for a, b in zip(bounds, bounds[1:]) if text[a:b].strip()]


def candidates(moves, ply, trail, start, stop):
    """Every board a sentence spanning text[start:stop] can be about."""
    out = []
    if isinstance(moves, str):
        for at in (ply - 1, ply, len(moves.split())):
            board = board_at(moves, at) if at >= 0 else None
            if board is not None:
                out.append(board)
    before = [b for at, b in trail if at < start]
    if before:
        out.append(before[-1])
    out += [b for at, b in trail if start <= at < stop]
    return out


def line_boards(moves):
    """Every position a move sequence passes through."""
    board, out = chess.Board(), [chess.Board()]
    for san in moves.split():
        try:
            board.push_san(san)
        except ValueError:
            break
        out.append(board.copy())
    return out


def after_captures(boards):
    """The boards, and each one a capture later: "the bishop takes it and White is two pawns up"
    names the capture in words, not in SAN."""
    out = list(boards)
    for b in boards:
        for move in b.legal_moves:
            if b.is_capture(move):
                nxt = b.copy(stack=False)
                nxt.push(move)
                out.append(nxt)
    return out


def within(actual, claimed, hedge):
    hedge = (hedge or "").strip().lower()
    if claimed == 0:
        return actual <= 35
    if hedge in ("over", "more than", "just over"):
        return actual >= 0.85 * claimed - 5
    if hedge in ("under", "less than"):
        return actual <= 1.15 * claimed + 10
    if hedge in ("almost", "nearly", "just under"):
        return 0.5 * claimed <= actual <= 1.15 * claimed + 10
    return 0.6 * claimed <= actual <= 1.5 * claimed + 15


def plan_moves(board, text, side, seq=None):
    """Moves a plan's `next` names that cannot be played from the end of the line, in order or alone.

    Dots mark a Black move; a bare one may be either side's ("If White plays Bg4" in a Black
    course), so it fails only when neither can play it."""
    bad = []
    seq = (seq or board).copy()
    for m in PLAN_MOVE.finditer(text):
        san = m.group(2)
        words = san.lower()
        pawn = san[0] in "abcdefgh" and not words.startswith("castle")
        if words.startswith("castle"):
            san = CASTLE_WORDS.get(words, "O-O")
        elif san[0] not in "KQRBNO" and not pawn:
            continue
        before = text[:m.start()].lower()
        if before.endswith(("no ", "not ", "never ")) or (pawn and before.endswith(("on ", "to ", "from ", "the ", "of "))):
            continue
        if text[m.end():m.end() + 1] in "-–":
            continue            # a route ("Ne2–g3", "...Qe8-d7"), not a move from here
        sentence = sentence_at(text, m.start())
        if NUMBERED.search(sentence) or any(word in sentence.lower() for word in DELIBERATE):
            continue            # a numbered variation is cited_moves' to check
        movers = [chess.BLACK] if m.group(1) else [side, not side]
        played = None
        for mover in movers:
            for start in (seq, board):
                work = start.copy()
                if work.turn != mover:
                    work.push(chess.Move.null())
                try:
                    work.push_san(san)
                except ValueError:
                    # "Develop the bishop, then O-O": the way is cleared in words, so a castling
                    # right is enough, and the board plays it as though the way were clear.
                    if not san.startswith("O-O") or not (work.has_queenside_castling_rights(mover) if san == "O-O-O"
                                                         else work.has_kingside_castling_rights(mover)):
                        continue
                    rank = 0 if mover == chess.WHITE else 7
                    king, rook = (2, 3) if san == "O-O-O" else (6, 5)
                    for f in ((1, 2, 3) if san == "O-O-O" else (5, 6)) + (4,):
                        work.remove_piece_at(chess.square(f, rank))
                    work.remove_piece_at(chess.square(0 if san == "O-O-O" else 7, rank))
                    work.set_piece_at(chess.square(king, rank), chess.Piece(chess.KING, mover))
                    work.set_piece_at(chess.square(rook, rank), chess.Piece(chess.ROOK, mover))
                    work.clean_castling_rights()
                    work.turn = not mover
                played = work
                break
            if played is not None:
                break
        if played is not None:
            seq = played
        elif not pawn and not words.startswith("castle"):
            # A pawn named without a number may be a square ("the pawn on b3"), and the castling
            # words are plans, not moves: neither is a claim to fail, but either moves the board on.
            bad.append(f"{m.group(1) or ''}{san}")
    return bad, seq


def check(where, moves, ply, text, ctx, scores):
    """Yield (claim, why, sentence) for every claim in `text` no position it can mean supports."""
    loose = not isinstance(moves, str)
    trail = []
    for _ in cited_moves(text, moves, loose=loose, trail=trail):
        pass
    if ctx.get("next") and not loose:
        board = board_at(moves, ply)
        if board is not None:
            side = chess.WHITE if ctx["side"] == "white" else chess.BLACK
            # A plan's moves run on from one item to the next ("Castle long." then "...Kb1").
            bad, ctx["seq"] = plan_moves(board, text, side, ctx.get("seq"))
            for san in bad:
                yield san, "cannot be played from the end of the line, in sequence or on its own", text
    for start, stop, sentence in sentences(text):
        low = sentence.lower()
        boards = candidates(moves, ply, trail, start, stop)
        spelled = [b for at, b in trail if start <= at < stop]
        if not boards or (NUMBERED.search(sentence) and not spelled):
            continue            # about a variation that never reaches a board here
        # A sentence that spells out its own moves is about where they lead: where it stands is
        # read at the last of them, and not at all when that one is unscored. What a move costs
        # against another ("a quarter of a pawn worse than 4...Nxe4") is any difference.
        pool = [scores[b.epd()] for b in boards if b.epd() in scores]

        def standing_at(at):
            """The score a claim at text offset `at` is about: where the last move spelled before
            it lands (on every board it can land on, all of them scored), else the ply's own."""
            prior = [(pos, b) for pos, b in trail if pos < at]
            if not prior:
                return [scores[b.epd()] for b in boards if b.epd() in scores]
            final = max(pos for pos, _ in prior)
            last = [b for pos, b in prior if pos == final]
            return [scores[b.epd()] for b in last] if all(b.epd() in scores for b in last) else []

        claims = [(m, PAWN_PARTS[m.group("amt").lower()], m.group("q")) for m in EVAL_PART.finditer(sentence)]
        if "engine" in low:
            claims += [(m, PAWNS[m.group("amt").lower()], m.group("q")) for m in EVAL_WHOLE.finditer(sentence)]
            claims += [(m, 0, None) for m in EVAL_LEVEL.finditer(sentence) if "material" not in low]
        for m, cp, hedge in claims:
            standing = standing_at(start + m.start())
            if " than " in low and any(b.epd() not in scores for b in spelled):
                standing = []   # "5.e5 is a pawn worse than 5.Qd2" with one side unscored: no way to judge
            evals = [abs(v) for v in standing] + [abs(x - y) for x in pool for y in pool if x != y]
            if standing and not any(within(v, cp, hedge) for v in evals):
                yield m.group(0), f"the shipped evals there read {', '.join(f'{v / 100:+.2f}' for v in sorted(set(standing)))}", sentence
        material = {abs(balance(b)) for b in after_captures(boards)}
        for m in MATERIAL.finditer(sentence):
            n = 1 if m.group("amt").lower() in ("a", "one", "an") else 2 if m.group("amt").lower() == "two" else 3
            what = m.group("what").lower()
            value = 3 * n if what == "piece" else 2 * n if what == "exchange" else n
            if m.group("first"):
                first = WORTH[m.group("first").lower()]
                value = first + value if m.group("op").lower() == "and" else first - value
            want = {value - 1, value, value + 1} if what != "pawn" or m.group("first") else {value}
            if not material & want:
                yield m.group(0), f"the material balance there is {', '.join(map(str, sorted(material)))}", sentence
        for m in PAWNS_EACH.finditer(sentence):
            n = NUMBERS[m.group(1).lower()]
            if not any(len(b.pieces(chess.PAWN, chess.WHITE)) == n == len(b.pieces(chess.PAWN, chess.BLACK)) for b in boards):
                counts_seen = sorted({f"{len(b.pieces(chess.PAWN, chess.WHITE))}-{len(b.pieces(chess.PAWN, chess.BLACK))}"
                                      for b in boards})
                yield m.group(0), f"the pawns there are {', '.join(counts_seen)} (White-Black)", sentence
        if MATERIAL_LEVEL.search(sentence) and 0 not in material:
            yield "material level", f"the material balance there is {', '.join(map(str, sorted(material)))}", sentence
        if LONG_DIAGONAL.search(sentence):
            squares = [next(g for g in m.groups() if g) for m in BISHOP_AT.finditer(sentence)]
            if squares and not any(chess.square_file(sq) == chess.square_rank(sq) or
                                   chess.square_file(sq) + chess.square_rank(sq) == 7
                                   for sq in map(chess.parse_square, squares)):
                yield "long diagonal", f"a bishop on {', '.join(squares)} is on neither a1-h8 nor h1-a8", sentence
        # "Open" is said of a half-open file too ("the h-file is open for your rook"), so this
        # fails only on a file both sides still have a pawn on.
        for m in OPEN_FILE.finditer(sentence) if not loose else ():
            f = ord((m.group(1) or m.group(2)).lower()) - 97
            if all({b.piece_at(chess.square(f, r)).color for r in range(8) if b.piece_type_at(chess.square(f, r)) ==
                    chess.PAWN} == {chess.WHITE, chess.BLACK} for b in boards):
                yield m.group(0), "both sides have a pawn on that file in every position the sentence can mean", sentence
        # A piece named on a square is checked against the whole line, past and future, and not
        # in a plan's next moves, which are about positions the line never shows.
        if not ctx.get("next") and not ctx.get("future") and not loose:
            everywhere = line_boards(moves) + boards
            for m in PIECE_ON.finditer(sentence):
                kind, square = PIECES[m.group(1)], chess.parse_square(m.group(2))
                if not any(b.piece_type_at(square) == kind for b in everywhere):
                    yield m.group(0), f"no {m.group(1)} stands on {m.group(2)} anywhere in the line", sentence
        record = ctx.get("record")
        for m in SCORED.finditer(sentence):
            if record and not loose:
                who, way = m.group(1).lower(), m.group(2).lower()
                other = "black" if who == "white" else "white"
                ahead = record[who] > record[other] if way in ("better", "more") else record[who] < record[other]
                if not ahead and record[who] != record[other]:
                    yield m.group(0), (f"the line's record ({record['games']:,} games) has White {record['white']}%, "
                                       f"Black {record['black']}%"), sentence


def allowed(op_id):
    """Intended exceptions to --check, from prose-allow.json beside this script."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "prose-allow.json")
    if not os.path.exists(path):
        return []
    with open(path, encoding="utf-8") as f:
        return json.load(f).get(op_id, [])


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("opening")
    ap.add_argument("--counts", action="store_true",
                    help="print board counts beside every sentence using a claim word")
    ap.add_argument("--check", action="store_true",
                    help="assert the checkable claims and print only the ones that fail")
    args = ap.parse_args()

    op = opening(args.opening)
    if args.check:
        scores, allow = shipped_scores(), allowed(args.opening)
        failed = excused = 0
        for where, moves, ply, text, ctx in texts(op):
            if not text:
                continue
            found = [(f"cites {claim}, which is illegal there", why, sentence)
                     for claim, why, sentence in cited_moves(text, moves, loose=not isinstance(moves, str))
                     if not any(word in sentence.lower() for word in DELIBERATE)]
            found += [(f"says '{claim}'", why, sentence) for claim, why, sentence in check(where, moves, ply, text, ctx, scores)]
            for claim, why, sentence in found:
                if any(a["where"] == where and a["claim"] in claim for a in allow):
                    excused += 1
                    continue
                failed += 1
                print(f"!! {where}: {claim}: {why}\n   {sentence.strip()[:220]}")
        print(f"{failed} claim(s) failed" + (f", {excused} allowed by prose-allow.json" if excused else ""))
        raise SystemExit(1 if failed else 0)

    bad = stated = claims = 0
    for where, moves, ply, text, ctx in texts(op):
        if not text:
            continue
        loose = not isinstance(moves, str)
        for claim, why, sentence in cited_moves(text, moves, loose=loose):
            if any(word in sentence.lower() for word in DELIBERATE):
                stated += 1
                print(f"-- {where}: cites {claim}, illegal, and the sentence says so.")
                continue
            bad += 1
            print(f"!! {where}: cites {claim}, which is illegal there — {why}")
            print(f"   {sentence[:200]}")
        if args.counts and ctx.get("record") and RESULTS.search(text):
            r = ctx["record"]
            claims += 1
            print(f"\n-- {where}   [results]\n   record at ply {r['at']}: {r['games']:,} master games, White {r['white']}%, "
                  f"draw {r['draw']}%, Black {r['black']}%\n   {text[:200]}")
        if args.counts:
            low = text.lower()
            hits = [w for w in CLAIM_WORDS if w in low]
            geometry = [w for w in GEOMETRY_WORDS if w in low]
            if hits or geometry:
                claims += 1
                print(f"\n-- {where} @ {position_label(moves, ply)}   "
                      f"[{', '.join(hits + geometry)}]")
                # `theory` and `progression` belong to every line at once, so there
                # is no one board to count. Say so rather than picking a line's
                # board and printing numbers that describe a different position.
                if loose:
                    print("   spans every line — no single position to count against")
                elif (board := board_at(moves, ply)) is None:
                    print("   position not reachable")
                else:
                    print(f"   {counts(board)}")
                    for row in guards(board, text)[:8]:
                        print(f"      {row}")
                print(f"   {text[:200]}")

    print(f"\n{bad} cited move(s) illegal, {stated} more the text calls illegal on purpose."
          + (f"  {claims} sentence(s) with a claim word — check each against the counts."
             if args.counts else "  Add --counts to audit the claim words too."))
    raise SystemExit(1 if bad else 0)


if __name__ == "__main__":
    main()
