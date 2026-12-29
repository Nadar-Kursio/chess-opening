"""Compile the course: validate every line, generate move intel, emit the JSON.

Run from the repo root:

    python3 src/build.py --emit     validate everything, write web/content/

Every move in every line is replayed on a real board. An illegal move fails the
build loudly, naming the opening, line and ply. The site under web/ consumes
what this writes; nothing else does.
"""
import json
import os
import re
import shutil
from html import escape

try:
    import chess
except ModuleNotFoundError:
    # The dependency lives in a virtualenv, so the system python3 will not find
    # it. Saying so beats a traceback that only names the missing module.
    raise SystemExit(
        "python-chess is not installed for this interpreter.\n"
        "\n"
        "  Run the build with the project's virtualenv:\n"
        "    .venv/bin/python3 src/build.py\n"
        "\n"
        "  or activate it once for this shell:\n"
        "    source .venv/bin/activate\n"
        "\n"
        "  If .venv does not exist yet:\n"
        "    python3 -m venv .venv && .venv/bin/pip install -r requirements.txt"
    )

from content.common import COMMON
from content.openings import load
from content.sections import SECTIONS
from content.structures import STRUCTURES
from engine.board import board_array
from engine.intel import move_data
from engine.lesson import build_lesson
from engine.marks import BLUNDER, DECIDED, INACCURACY, classify, sacrifice
from engine.notes import parse_notes

SRC = os.path.dirname(os.path.abspath(__file__))
NOTES = os.path.join(SRC, "content", "notes")
EVALS = os.path.join(SRC, "content", "evals")
PRIMER = os.path.join(SRC, "content", "primer.html")
OPENING_NAMES = os.path.join(SRC, "content", "opening-names.json")
WEB_CONTENT = os.path.join(os.path.dirname(SRC), "web", "content")

# The openings the app under web/ ships. --emit writes only these; validation
# still covers the whole catalogue, so an opening joins the new site by giving
# its lines slugs and adding its id here — nothing else changes.
PORTED = ["ruylopez", "scholarsmate", "friedliver", "london", "sicilian", "scandinavian",
          "londonb2", "londonh5hunt", "portuguesepin", "timmanknight", "legalsmate",
          "blackburneshilling", "siberiantrap", "magnussmith", "englundtrap", "elephanttrap",
          "noahsark", "fishingpole", "queensgambit", "jobava", "jobavafork", "jobavaqa5",
          "carokann", "carokannf7", "carokannh4", "vienna", "viennaqg4", "viennafork", "slavqb3", "slav", "kid",
          "italian", "french"]

OPENING_NOTE = ("The starting position. White moves first, and that single tempo "
                "is the whole reason opening theory exists.")


LINE_EXTRAS = ("tier", "drill", "plan", "record", "side")

RECORD_KEYS = ("at", "games", "white", "draw", "black")

TIERS = ("Foundation", "Structure", "Plans", "Mastery")
SEVERITIES = ("blunder", "inaccuracy", "playable")

SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")


def slug_errors(op_id, lines):
    """What the lines' slugs get wrong, for an opening the web app ships.

    Slugs are authored, not derived: line names carry '—', '×' and '!?', which
    no derivation rule would turn into a URL anyone should have to read. A slug
    is the line's stable identity — its URL and its progress key — so it must
    exist, read like a path segment, and never collide within the opening.
    """
    out = []
    seen = {}
    for i, line in enumerate(lines):
        where = f"{op_id} / line {i} '{line.get('name')}'"
        slug = line.get("slug")
        if not slug or not SLUG_RE.match(slug):
            out.append(f"{where}: needs a slug — lowercase letters, digits and hyphens")
            continue
        if slug in seen:
            out.append(f"{where}: slug '{slug}' already belongs to line {seen[slug]}")
        seen[slug] = i
    return out


def san_overclaim(board, move, san):
    """What an authored SAN token claims and the move does not do, or None.

    Legality is not enough. python-chess reads `Bxd4` on an empty d4 as `Bd4` and
    `Qh4#` on a mere check as `Qh4+`, so a marker that lies is legal, silent, and
    ships to the learner as a fact about the position.

    Disambiguation is deliberately not compared: `Nge7` where `Ne7` is
    unambiguous names the knight for the reader, and that is a choice, not a
    claim.
    """
    if ("x" in san) != board.is_capture(move):
        return "says a capture that is not one" if "x" in san else "is a capture and does not say so"
    if san.endswith("#"):
        after = board.copy()
        after.push(move)
        if not after.is_checkmate():
            return "claims mate, and the move is not mate"
    elif san.endswith("+") and not board.gives_check(move):
        return "claims check, and the move gives none"
    return None


def record_errors(where, record, moves):
    """What a line's `record` gets wrong about the games behind it, if anything.

    The numbers come from counting real games (the `explorer.py` script in the
    research skill), so nothing here can tell a true count from an invented one.
    What it can do is stop the two mistakes that make the bar lie about itself:
    shares that do not add up to a whole result, and a ply that is not on this
    line -- `at` names the position counted, and a record measured somewhere the
    reader never visits is a number about a different opening.
    """
    out = []
    missing = [k for k in RECORD_KEYS if k not in record]
    if missing:
        return [f"{where}: record is missing {missing}"]
    if not 0 <= record["at"] <= len(moves):
        out.append(f"{where}: record counted at ply {record['at']}, "
                   f"and the line is {len(moves)} moves long")
    share = record["white"] + record["draw"] + record["black"]
    if share != 100:
        out.append(f"{where}: record shares add up to {share}%, not 100%")
    if record["games"] < 1:
        out.append(f"{where}: record covers no games")
    return out


class BranchIndex:
    """The opening's deviations, resolved from SAN prefixes to positions.

    Deviations are authored by the position they answer, not by a ply number.
    The Italian's main line and its Two Knights line share their first five
    moves, and the Four Knights transposes into three of the same positions;
    keyed by ply, that content would have to be written out several times and
    would drift apart the first time one copy was edited.

    EPD, not FEN: it carries castling rights and the en-passant square but not
    the move counters, which is exactly what position identity means here.

    Each set is built at most once and handed out by index, so a position four
    lines pass through still ships its deviations one time.
    """

    def __init__(self, op, errors, notes, evals):
        self.op_id = op["id"]
        self.errors = errors
        self.notes = notes
        self.evals = evals
        self.sets = []          # what gets emitted
        self.authored = {}      # epd -> raw entries
        self.built = {}         # epd -> index into self.sets
        self.played = {}        # epd -> the moves the lines themselves play there
        for prefix, entries in (op.get("branches") or {}).items():
            board = chess.Board()
            try:
                for san in prefix.split():
                    board.push_san(san)
            except Exception as e:
                errors.append(f"{op['id']}: branch prefix '{prefix}' is not playable: {e}")
                continue
            if board.epd() in self.authored:
                errors.append(f"{op['id']}: branch prefix '{prefix}' reaches a position "
                              f"another prefix already covers")
                continue
            self.authored[board.epd()] = entries

    def slot(self, board, where, ply, played=None):
        epd = board.epd()
        if played is not None:
            self.played.setdefault(epd, set()).add(played)
        if epd not in self.authored:
            return None
        if epd not in self.built:
            self.built[epd] = len(self.sets)
            self.sets.append(build_branches(self.op_id, f"{where} / ply {ply}", board,
                                            self.authored[epd], ply, self.errors,
                                            self.notes, self.evals))
        return self.built[epd]

    def unused(self, op_id):
        return [f"{op_id}: branches authored for a position no line reaches"
                for epd in self.authored if epd not in self.built]

    def dead(self, op_id):
        """Entries that can never render, because they are the move the line plays.

        The renderer drops a deviation that matches the line's own next move --
        rightly, since it is not a deviation from that line. When several lines
        share a position that is harmless: the entry still shows for the others.
        When only one line passes through, the entry is invisible, the build is
        happy, and the author has no way to find out.
        """
        out = []
        for epd, entries in self.authored.items():
            plays = self.played.get(epd, set())
            for br in entries:
                if plays and plays == {br.get("san")}:
                    out.append(f"{op_id}: deviation '{br.get('san')}' is the move every line "
                               f"plays there, so it never renders")
        return out


def build_branches(op_id, where, board, entries, ply, errors, notes, evals):
    """Validate and build the deviations attached to one position.

    `board` is the position the branches answer, so every branch is parsed
    against the real position and every continuation is replayed from after the
    branch move.

    A branch is built in the same ply shape as a main line. That is the whole
    trick: the board, the arrows, the move tape and the commentary all render a
    deviation with no code of their own.

    A branch that happens to be the move some line plays is NOT filtered here.
    Positions are shared, so the same move can be a deviation from one line and
    the main move of another; only the line being rendered knows which, and it
    drops it at render time.
    """
    out = []
    for br in entries:
        san = br.get("san", "")
        if br.get("severity") not in SEVERITIES:
            errors.append(f"{where} branch '{san}': severity {br.get('severity')!r} "
                          f"is not one of {SEVERITIES}")
        if br.get("tier") and br["tier"] not in TIERS:
            errors.append(f"{where} branch '{san}': tier {br['tier']!r} is not one of {TIERS}")

        work = board.copy()
        try:
            work.parse_san(san)
        except Exception as e:
            errors.append(f"{where} branch '{san}': {e}")
            continue

        plies, sacs, books, num = [], [], [], ply
        for i, step in enumerate([san] + br.get("line", "").split()):
            try:
                played = work.parse_san(step)
            except Exception as e:
                errors.append(f"{where} branch '{san}' / continuation {i} '{step}': {e}")
                break
            claim = san_overclaim(work, played, step)
            if claim:
                errors.append(f"{where} branch '{san}' / continuation {i} '{step}': {claim}")
            mover = "w" if work.turn == chess.WHITE else "b"
            arrows, tactics = move_data(work, played)
            sacs.append(sacrifice(work, played))
            books.append(evals is not None and evals.book(op_id, work, step))
            work.push(played)
            plies.append({
                "san": step, "fen": board_array(work),
                "from": chess.square_name(played.from_square),
                "to": chess.square_name(played.to_square),
                "num": f"{(num + 1) // 2}.{'' if mover == 'w' else '..'}{step}",
                "turn": mover, "check": work.is_check(),
                "arrows": arrows, "tactics": tactics,
            })
            # Each branch position ships its legal moves too: the trainer quizzes
            # the reply to a deviation and plays branches out in free practice,
            # so the board is an input surface here exactly as on a line.
            plies[-1]["legal"] = packed_legal(work)
            notes.attach(work, plies[-1])
            evals.attach(op_id, work, plies[-1], f"{where} branch '{san}' / {step}")
            num += 1

        classify(plies, sacs, before=evals.context(op_id, board), book=books)
        record = {"san": san, "sev": br["severity"], "why": br["why"], "plies": plies}
        for key in ("tier", "name", "see"):
            if br.get(key):
                record[key] = br[key]
        out.append(record)
    return out


class EvalIndex:
    """Every scored position, keyed by EPD, across every opening that has a file.

    One index rather than one per opening, because a position is a position: the
    Four Knights transposing into a Ruy Lopez position gets the Ruy Lopez's
    number without either file knowing about the other, exactly the way branches
    and personal notes already work.

    A missing score is a warning, not an error. The files are generated from the
    content, so any edit to a line puts them out of date, and stopping the build
    over that would mean a typo in a note could not be fixed without an hour of
    engine time first. The count is printed on every build instead, and it is the
    only thing that will tell you the bar has gaps.
    """

    def __init__(self, errors):
        self.scores = {}        # epd -> {"v": cp, "n": mate}
        self.covered = set()    # opening ids with a file of their own
        self.skipped = set()    # model games their file deliberately left out
        self.depth = None
        self.engine = None
        self.generated = None
        self.used = set()
        self.missing = []
        # Book moves (book.py): moves masters play, whose inaccuracy mark marks.classify drops.
        # Per course, unlike the scores: book.py leaves out trap courses and the moves a course
        # authors as a mistake, so the same move can be book in one course and marked in another.
        self.books = {}
        folder = os.path.join(os.path.dirname(EVALS), "book")
        for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
            with open(os.path.join(folder, name), encoding="utf-8") as f:
                try:
                    data = json.load(f)
                except ValueError as e:
                    errors.append(f"book/{name}: {e}")
                    continue
            self.books[name[:-len(".json")]] = {(epd, san) for epd, moves in data["positions"].items() for san in moves}
        for name in sorted(os.listdir(EVALS)) if os.path.isdir(EVALS) else []:
            if not name.endswith(".json"):
                continue
            self.covered.add(name[:-len(".json")])
            with open(os.path.join(EVALS, name), encoding="utf-8") as f:
                try:
                    data = json.load(f)
                except ValueError as e:
                    errors.append(f"evals/{name}: {e}")
                    continue
            # One depth for every number on the page. Two positions searched to
            # different depths cannot be compared, and the bar is on screen for
            # both of them precisely so they can be.
            if self.depth is not None and data.get("depth") != self.depth:
                errors.append(f"evals/{name}: searched at depth {data.get('depth')}, and "
                              f"another file used {self.depth} — one bar, one depth")
                continue
            self.depth = data.get("depth")
            self.engine = data.get("engine")
            self.generated = data.get("generated")
            self.skipped.update(data.get("skipped") or [])
            for epd, score in (data.get("scores") or {}).items():
                if not isinstance(score, dict) or not isinstance(score.get("v"), int):
                    errors.append(f"evals/{name}: {epd!r} has no centipawn score")
                    continue
                self.scores[epd] = score

    def attach(self, op_id, board, ply, where, scope=None):
        """Hang this position's score off the ply record, if there is one.

        Gated on the opening having a file of its own, and not merely on the
        position happening to be in one. Scores are keyed by position, so a
        transposition into a scored line would otherwise light up a bar for four
        plies of an opening that has none -- and a bar that comes and goes inside
        one variation is worse than no bar at all.

        `scope` is the model game a position belongs to, if any. A game its file
        names as skipped is out of scope rather than unscored: it draws no bar and
        is not reported as a gap. That is the same all-or-nothing rule one level
        down -- a game whose bar stopped at move fifteen would read as a bug, so
        a game is either scored throughout or not at all.
        """
        if op_id not in self.covered or (scope is not None and scope in self.skipped):
            return
        score = self.scores.get(board.epd())
        if score is None:
            self.missing.append(where)
            return
        self.used.add(board.epd())
        ply["ev"] = score["v"]
        if score.get("n") is not None:
            ply["mate"] = score["n"]

    def book(self, op_id, board, san):
        """Whether `san` from `board` is a book move in this course, by its book.py file."""
        return (board.epd(), san) in self.books.get(op_id, ())

    def context(self, op_id, board):
        """This position's score as a bare pseudo-ply, or None.

        For classifying a branch: its first move is played FROM a line position
        whose ply record is not at hand, and the move's cost needs the number
        that was there. Same coverage gate as attach, so a transposition into a
        scored opening cannot conjure marks for one that has no file.
        """
        if op_id not in self.covered:
            return None
        score = self.scores.get(board.epd())
        if score is None:
            return None
        out = {"ev": score["v"]}
        if score.get("n") is not None:
            out["mate"] = score["n"]
        return out

    def report(self):
        if not self.scores:
            return
        print(f"engine scores: {len(self.used)} of {len(self.scores)} positions used, "
              f"depth {self.depth}, {self.engine}")
        for game in sorted(self.skipped):
            print(f"  game '{game}' is deliberately unscored")
        if self.missing:
            print(f"  warning: {len(self.missing)} positions have no score — "
                  f"re-run position-evals.py. First: {self.missing[0]}")
        short = sum(1 for epd in self.used if "d" in self.scores[epd])
        if short:
            print(f"  {short} shipped scores stopped short of depth {self.depth} by position-evals.py's node cap "
                  f"(their \"d\"); --nodes 0 searches them in full")
        stale = len(self.scores) - len(self.used)
        if stale:
            print(f"  warning: {stale} scored positions no line reaches any more")


class NoteIndex:
    """One opening's personal notes, resolved from moves to positions.

    Same trick as BranchIndex and for the same reason: a note is authored after
    the move it is about, and stored against the position that move reaches. So
    a note written once in whatever move order the author happens to use shows
    up in every line, deep dive and deviation of that opening that arrives
    there -- and the transposition that would break a ply-keyed note is simply
    not a case this has to handle.

    The price is that a note can attach to nothing at all, when the author's
    move order reaches a position no line does. That is a warning rather than an
    error: the notes file is prose, and stopping the whole build over one
    sentence with nowhere to go would hide the twenty that landed.

    Prose here is escaped, unlike the authored content in content/ -- this file
    is typed casually and a stray '<' should not be the author's problem.
    """

    def __init__(self, op_id, errors):
        self.notes = {}         # epd -> what the ply record carries
        self.origin = {}        # epd -> where it was written, for the report
        self.used = set()
        try:
            with open(os.path.join(NOTES, f"{op_id}.txt"), encoding="utf-8") as f:
                text = f.read()
        except FileNotFoundError:
            return              # an opening nobody has taken notes on yet

        where = f"notes/{op_id}.txt"
        blocks, problems = parse_notes(text, where)
        errors.extend(problems)

        for block in blocks:
            board = chess.Board()
            for item in block["items"]:
                at = f"{where} line {item['at']} '{item['san']}'"
                try:
                    move = board.parse_san(item["san"])
                except Exception as e:
                    # Every note after this one would be a move out of step, so
                    # the block stops here rather than reporting all of them.
                    errors.append(f"{at}: {e}")
                    break
                claim = san_overclaim(board, move, item["san"])
                if claim:
                    errors.append(f"{at}: {claim}")
                board.push(move)
                note = self.record(item)
                if note is None:
                    continue
                epd = board.epd()
                if epd in self.notes:
                    errors.append(f"{at}: a note is already attached to this position")
                    continue
                self.notes[epd] = note
                self.origin[epd] = f"'{block['title']}' / {item['san']} (line {item['at']})"

    @staticmethod
    def record(item):
        note = {}
        if item.get("text"):
            note["text"] = escape(item["text"])
        for key in ("arrows", "spots"):
            if item.get(key):
                note[key] = item[key]
        return note or None

    def attach(self, board, ply):
        """Hang the note for this position, if there is one, off the ply record."""
        note = self.notes.get(board.epd())
        if note is not None:
            self.used.add(board.epd())
            ply["mine"] = note

    def unplaced(self, op_id):
        return [f"{op_id}: note on {self.origin[epd]} attaches to no position "
                f"this opening reaches"
                for epd in self.notes if epd not in self.used]


def unit_gaps(op, lines):
    """Chapters the trainer's course path can't place, as (errors, warnings).

    The path makes a unit of each progression stage, and a chapter goes to the stage
    of its tier or else the nearest earlier one (a trap course's one Foundation stage
    takes its Structure chapters too). A tier with no stage at or before it has no unit
    to go to. A repertoire course with a tier no stage names is merged into an earlier
    unit, which is likely not what its author meant."""
    errors, warnings = [], []
    staged = {s["tier"] for s in op["progression"]["stages"]}
    first = min((TIERS.index(t) for t in staged), default=len(TIERS))
    for line in lines:
        tier = line.get("tier")
        if not tier or tier in staged:
            continue
        where = f"{op['id']} / '{line.get('slug')}'"
        if TIERS.index(tier) < first:
            errors.append(f"{where}: tier {tier} comes before every progression stage, so the course path has no unit for it")
        elif op.get("section") != "traps":
            warnings.append(f"{where}: no progression stage for tier {tier}, so the course path puts it in an earlier unit")
    return errors, warnings


def with_deep_line(op):
    """Append the deep dive as an extra line, inheriting the main line's notes.

    A deep dive continues line 0, so it reuses that line's commentary for the
    moves they share and only supplies notes for the moves beyond it. It inherits
    line 0's optional settings too -- a deep dive of a drilled line is drilled.
    """
    deep = op["deep"]
    main = op["lines"][0]
    main_moves = main["moves"].split()
    if deep["moves"].split()[:len(main_moves)] != main_moves:
        raise SystemExit(f"{op['id']}: deep dive does not continue the main line")

    notes = dict(main["notes"])
    notes.update(deep["notes"])
    line = {
        "name": deep["name"],
        "note": deep["note"],
        "moves": deep["moves"],
        "notes": notes,
    }
    # The slug is deliberately NOT inherited: it is the line's identity, and two
    # lines sharing one would collide in the URL and the progress key alike.
    if deep.get("slug"):
        line["slug"] = deep["slug"]
    for key in LINE_EXTRAS:
        value = deep.get(key, main.get(key))
        if value is not None:
            line[key] = value
    return op["lines"] + [line]


def packed_legal(board):
    """Every legal move from this position, as fixed-width 4-char UCI records.

    Fixed width so the client can require a match to land on a record boundary.
    With a variable-width list, a plain substring search would match the tail of
    one move against the head of the next and call an illegal move legal.

    Promotions collapse to their from/to, which is all the drill ever compares --
    and no opening line reaches one.
    """
    seen = []
    for move in board.legal_moves:
        uci = chess.square_name(move.from_square) + chess.square_name(move.to_square)
        if uci not in seen:
            seen.append(uci)
    return "".join(seen)


def build_line(op_id, index, line, errors, branches=None, notes=None, evals=None):
    """Replay one line, returning its ply-by-ply record.

    Every position carries `legal` -- the only chess legality the browser ever
    sees. The board is an input surface on every position, so a ply without the
    list is one where the pieces go quiet; that is why it is unconditional, the
    final position included. It hangs off the ply that OWNS the position, not
    off the move played from it: those are two different positions, and putting
    them on one record invites a fencepost bug.

    Both sides, not just the learner's. The drill only ever asks about the
    learner's moves, but the deviation picker is the learner entering what their
    OPPONENT played, and telling them it is illegal is the one thing it must not
    get wrong.
    """
    board = chess.Board()
    plies = [{
        "san": "", "fen": board_array(board), "from": None, "to": None,
        "note": OPENING_NOTE, "num": "", "turn": "w",
    }]
    sacs, books = [False], [False]
    where = f"{op_id} / line {index} '{line['name']}'"
    if evals is not None:
        evals.attach(op_id, board, plies[0], f"{where} / the starting position")

    for i, san in enumerate(line["moves"].split()):
        plies[i]["legal"] = packed_legal(board)
        if branches is not None:
            # Built once per position and referenced by index. Four Italian lines
            # share their opening moves, so emitting the set inline would ship
            # the same deviations three or four times over.
            slot = branches.slot(board, f"{op_id} / line {index} '{line['name']}'", i + 1,
                                 played=san)
            if slot is not None:
                plies[i]["bx"] = slot
        try:
            move = board.parse_san(san)
        except Exception as e:
            errors.append(f"{op_id} / line {index} '{line['name']}' / ply {i+1} '{san}': {e}")
            break
        claim = san_overclaim(board, move, san)
        if claim:
            errors.append(f"{op_id} / line {index} '{line['name']}' / ply {i+1} '{san}': {claim}")
        mover = "w" if board.turn == chess.WHITE else "b"
        arrows, tactics = move_data(board, move)   # board is the position BEFORE the move
        sacs.append(sacrifice(board, move))
        books.append(evals is not None and evals.book(op_id, board, san))
        board.push(move)

        ply = i + 1
        prefix = "" if mover == "w" else ".."
        plies.append({
            "san": san, "fen": board_array(board),
            "from": chess.square_name(move.from_square),
            "to": chess.square_name(move.to_square),
            "note": line["notes"].get(ply) or COMMON.get(f"{ply}:{san}"),
            "num": f"{(ply + 1) // 2}.{prefix}{san}",
            "turn": mover,
            "check": board.is_check(),
            "arrows": arrows, "tactics": tactics,
        })
        if notes is not None:
            notes.attach(board, plies[-1])
        if evals is not None:
            evals.attach(op_id, board, plies[-1], f"{where} / ply {ply} {san}")

    plies[-1]["legal"] = packed_legal(board)
    classify(plies, sacs, book=books)

    if line.get("record"):
        errors.extend(record_errors(f"{op_id} / line {index} '{line['name']}'",
                                    line["record"], line["moves"].split()))
    if line.get("side") and line["side"] not in ("white", "black"):
        errors.append(f"{op_id} / line {index} '{line['name']}': "
                      f"side {line['side']!r} is not a colour")

    out = {"name": line["name"], "note": line.get("note", ""), "plies": plies}
    # Forward the optional line-level settings. Building the record from a fixed
    # set of keys is what would otherwise drop them without a word.
    for key in ("slug", "tier", "plan", "record", "side"):
        if line.get(key):
            out[key] = line[key]
    return out


def load_generated(folder, op_id):
    path = os.path.join(os.path.dirname(EVALS), folder, f"{op_id}.json")
    if not os.path.exists(path):
        return None
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def move_verdicts(data):
    """Each asked position's legal moves with what the engine makes of them.

    Keyed the way the trainer keys a position. The severity is settled here so the
    browser only reads it, on marks.py's bands and against the best move in the same
    search, which is the comparison a lower depth still gets right.
    """
    out = {}
    for epd, moves in data["positions"].items():
        board = chess.Board(epd + " 0 1")
        sign = 1 if board.turn == chess.WHITE else -1
        best = max(sign * m[1] for m in moves.values())
        record = {}
        for uci, m in moves.items():
            cost = best - sign * m[1]
            # Once the game is lost, a further half-pawn is bookkeeping, as in marks.py.
            sev = "b" if cost >= BLUNDER else "i" if cost >= INACCURACY and best > -DECIDED else "g"
            record[uci] = [m[0], m[1], sev] + m[2:]
        out[board_array(board) + ("w" if board.turn == chess.WHITE else "b")] = record
    return out


def san_with_number(board, san):
    return f"{board.fullmove_number}.{'..' if board.turn == chess.BLACK else ''}{san}"


def scoresheet(sans):
    """1.d4 d5 2.Bf4, for telling apart two sidelines with the same move."""
    return " ".join(f"{i // 2 + 1}.{san}" if i % 2 == 0 else san for i, san in enumerate(sans))


def sideline_copy(item, before, after, branch):
    """The row's sentence and the detail's text, for a sideline the coach may never have written about."""
    line = item.get("line", "").split()
    first = san_with_number(after, line[0]) if line else None
    auto = san_with_number(after, item["auto"]) if item.get("auto") else None
    if item["kind"] == "keep":
        short = f"Play {auto}." if not line or line[0] == item["auto"] else f"{auto} holds. The course prefers {first}."
    elif item["kind"] == "answer":
        sign = 1 if after.turn == chess.WHITE else -1
        if not auto:
            short = f"Play {first}."
        elif sign * item["autoEv"] < 0:
            short = f"{auto} leaves you worse. Play {first}."
        else:
            short = f"{auto} gives away part of your edge. {first} is better."
    elif item["kind"] == "dodge":
        short = f"The natural {auto} walks into it. Play {first}."
    else:
        short = f"A mistake club players make. {first} leaves you clearly better."
    return short, branch["why"] if branch else short


def numbered_from(sans, start):
    """'2...e6 3.e3' for the plies of `sans` from index `start`, numbered as played from the start."""
    out = []
    for i in range(start, len(sans)):
        if i % 2 == 0:
            out.append(f"{i // 2 + 1}.{sans[i]}")
        else:
            out.append(f"{i // 2 + 1}...{sans[i]}" if i == start else sans[i])
    return " ".join(out)


def sideline_names(items):
    """A name for each sideline that no other shares and that says where it is: its move, then as
    few of the moves before it as tell it apart ("3...Bd6 after 2...e6 3.e3"). The London has eight
    3...e6 sidelines; a session header or a Recall card naming one has to say which."""
    rows = []
    for item in items:
        prefix = item["moves"].split()
        board = chess.Board()
        for san in prefix:
            board.push_san(san)
        rows.append((item["slug"], prefix, san_with_number(board, item["reply"])))
    take = {slug: min(2, len(prefix)) for slug, prefix, _ in rows}

    def name(slug, prefix, num):
        k = take[slug]
        return f"{num} after {numbered_from(prefix, len(prefix) - k)}" if k else f"{num} sideline"

    while True:
        names = {}
        for slug, prefix, num in rows:
            names.setdefault(name(slug, prefix, num), []).append((slug, prefix))
        clashes = [(slug, prefix) for group in names.values() if len(group) > 1 for slug, prefix in group
                   if take[slug] < len(prefix)]
        if not clashes:
            return {slug: name(slug, prefix, num) for slug, prefix, num in rows}
        for slug, _ in clashes:
            take[slug] += 1


def build_sideline(op, index, item, errors, evals, chapters, name):
    """One sideline's row and, unless a chapter already teaches it, its lesson: a Line that plays
    the chapter's moves to the moment Black leaves, so a session and Recall can treat it as one."""
    prefix = item["moves"].split()
    before = chess.Board()
    for san in prefix:
        before.push_san(san)
    num = san_with_number(before, item["reply"])
    after = before.copy()
    reply = after.parse_san(item["reply"])
    after.push(reply)
    row = {k: item[k] for k in ("slug", "kind", "pct", "games", "at", "chapter", "moment") if k in item}
    row.update(num=num, after=scoresheet(prefix), fen=board_array(after), **{"from": chess.square_name(reply.from_square),
                                                   "to": chess.square_name(reply.to_square)})
    if item["kind"] == "chapter":
        row["target"] = item["target"]
        row["short"] = f"Chapter {chapters[item['target']] + 1} teaches this."
        row["note"] = row["short"]
        return row

    # By position, because the sideline's move order needn't be the one the branch was written under.
    branch = None
    for key, entries in (op.get("branches") or {}).items():
        board = chess.Board()
        for san in key.split():
            board.push_san(san)
        if board.epd() == before.epd():
            branch = next((b for b in entries if b["san"] == item["reply"]), None)
            break
    row["short"], row["note"] = sideline_copy(item, before, after, branch)
    if branch and branch.get("name"):
        row["name"] = branch["name"]
    for key in ("auto", "autoEv", "best", "bestEv"):
        if item.get(key) is not None:
            row[key] = item[key]
    if item.get("auto"):
        row["auto"] = san_with_number(after, item["auto"])
    if item.get("best"):
        row["best"] = san_with_number(after, item["best"])

    line_moves = item["line"].split()
    first = after.parse_san(line_moves[0])
    row["play"] = {"from": chess.square_name(first.from_square), "to": chess.square_name(first.to_square)}
    row["yourMoves"] = (len(line_moves) + 1) // 2
    ply = len(prefix) + 1
    built = build_line(op["id"], index, {
        "name": name,
        "note": f"{item['pct']}% of club games at this point go this way." if item["pct"] else "This one is rare at club level, and worth knowing anyway.",
        "moves": " ".join(prefix + [item["reply"]] + line_moves),
        "notes": {ply: row["note"]},
        "slug": item["slug"],
    }, errors, evals=evals)
    built["start"] = len(prefix)
    row["line"] = built
    return row


def build_coaching(op, errors, evals):
    """What only the trainer reads: wrong-move verdicts and the sidelines. In its own file, so
    the course the static site ships is the same with or without it."""
    verdicts = load_generated("verdicts", op["id"])
    sidelines = load_generated("sidelines", op["id"])
    if not verdicts and not sidelines:
        return None
    out = {}
    if verdicts:
        out["verdicts"] = move_verdicts(verdicts)
        out["verdictDepth"] = verdicts["depth"]
    if sidelines:
        chapters = {line["slug"]: i for i, line in enumerate(op["lines"])}
        names = sideline_names(sidelines["sidelines"])
        out["sidelines"] = {
            **{k: sidelines[k] for k in ("source", "scanned", "games", "elo", "depth", "moments", "coverage")},
            "items": [build_sideline(op, 1000 + i, item, errors, evals, chapters, names[item["slug"]])
                      for i, item in enumerate(sidelines["sidelines"])],
        }
    return out


def opponent_keys(record):
    """Every position the trainer's opponent moves in, keyed as the trainer keys a position."""
    keys = set()
    sets = record.get("branchsets") or []
    sidelines = (record.get("coaching") or {}).get("sidelines") or {}
    walks = [(line, line.get("side", record["orientation"])) for line in record["lines"]]
    walks += [(item["line"], record["orientation"]) for item in sidelines.get("items", []) if item.get("line")]
    for line, side in walks:
        learner = side[0]
        for i, p in enumerate(line["plies"]):
            mover = "w" if i == 0 else ("b" if p["turn"] == "w" else "w")
            if mover == learner:
                continue
            keys.add(p["fen"] + mover)
            for br in sets[p["bx"]] if p.get("bx") is not None else []:
                for bp in br["plies"]:
                    after = "b" if bp["turn"] == "w" else "w"
                    if after != learner:
                        keys.add(bp["fen"] + after)
    return keys


def learner_keys(record):
    """Every position where the course has a move for the learner, keyed as the trainer keys one:
    where a club game stays in the course rather than leaving it."""
    keys = set()
    sets = record.get("branchsets") or []
    sidelines = (record.get("coaching") or {}).get("sidelines") or {}
    walks = [(line["plies"], line.get("side", record["orientation"])[0]) for line in record["lines"]]
    walks += [(item["line"]["plies"], record["orientation"][0]) for item in sidelines.get("items", []) if item.get("line")]
    walks += [([None] + br["plies"], record["orientation"][0]) for brs in sets for br in brs]
    for plies, learner in walks:
        for p, nxt in zip(plies, plies[1:]):
            if p is None:
                continue
            mover = "w" if not p["san"] else ("b" if p["turn"] == "w" else "w")
            if mover == learner:
                keys.add(p["fen"] + mover)
    return keys


# trainer/src/lib/spar.ts THIN: below this many club games the sparring partner follows the course.
CLUB_THIN = 20


def build_club(record, errors, warnings):
    """What club players play wherever the trainer's sparring partner moves, from club-moves.py.

    Each move ships with its square pair and the squares it changes, as square and what stands
    there after ("e1.g1Kh1.f1R"), because a move the course has no answer to still has to be
    shown and the browser can't play it out itself. The starting position is never counted (the
    stream is filtered on first moves)."""
    data = load_generated("club", record["id"])
    if not data:
        return None
    positions = {}
    exits = load_generated("exits", record["id"])
    answered = set(exits["positions"]) if exits else set()
    stays = learner_keys(record)
    unanswered = 0
    for epd, moves in data["positions"].items():
        board = chess.Board(epd + " 0 1")
        before = board_array(board)
        key = before + ("w" if board.turn == chess.WHITE else "b")
        out = []
        asks = exits and sum(moves.values()) >= CLUB_THIN
        for san, n in moves.items():
            try:
                move = board.parse_san(san)
            except ValueError as e:
                errors.append(f"club/{record['id']}: {san} from {epd}: {e}")
                continue
            after = board.copy()
            after.push(move)
            uci = chess.square_name(move.from_square) + chess.square_name(move.to_square)
            reached = board_array(after)
            diff = "".join(f"{'abcdefgh'[i % 8]}{8 - i // 8}{reached[i]}"
                           for i in range(64) if reached[i] != before[i])
            out.append([board.san(move), n, uci, diff, 1 if after.is_check() else 0])
            leaves = board_array(after) + ("w" if after.turn == chess.WHITE else "b") not in stays
            if asks and n >= exits["games"] and leaves and after.epd() not in answered and not after.is_game_over():
                unanswered += 1
        positions[key] = out
    if unanswered:
        warnings.append(f"exits/{record['id']}: {unanswered} club moves leave the course with no engine "
                        f"answer for the sparring end screen, re-run exits.py")
    missing = opponent_keys(record) - positions.keys() - {board_array(chess.Board()) + "w"}
    if missing:
        warnings.append(f"club/{record['id']}: {len(missing)} positions the opponent moves in have "
                        f"no club counts, re-run club-moves.py")
    out = {**{k: data[k] for k in ("source", "generated", "scanned", "games", "elo")}, "positions": positions}
    answers = exit_answers(record["id"], errors)
    if answers:
        out["answers"] = answers
    return out


def exit_answers(op_id, errors):
    """The engine's reply wherever a club move leaves the course, from exits.py, for the sparring
    end screen: keyed as the trainer keys the position after the leaving move, with the move's
    squares, the score and a short line as a scoresheet ("4.Nf3 Nc6 5.c3")."""
    data = load_generated("exits", op_id)
    if not data:
        return None
    out = {}
    for epd, a in data["positions"].items():
        board = chess.Board(epd + " 0 1")
        board.fullmove_number = a["ply"] // 2 + 1
        try:
            best = board.parse_san(a["best"])
            sans, b = [], board.copy()
            for san in a["line"].split():
                sans.append(san_with_number(b, san) if b.turn == chess.WHITE or not sans else san)
                b.push_san(san)
        except ValueError as e:
            errors.append(f"exits/{op_id}: {a['best']} / {a['line']} from {epd}: {e}")
            continue
        answer = {"num": san_with_number(board, board.san(best)), "from": chess.square_name(best.from_square),
                  "to": chess.square_name(best.to_square), "ev": a["v"], "line": " ".join(sans)}
        if "n" in a:
            answer["mate"] = a["n"]
        out[board_array(board) + ("w" if board.turn == chess.WHITE else "b")] = answer
    return out


def course_gaps(op):
    """What a ported course is missing that nothing else would mention.

    No evals file at all reads as a clean build ("0 positions missing"), and a deviation's
    `line` that stops on the opponent's move leaves the learner's next move untaught, which the
    sparring partner then meets as the end of the prep."""
    out = []
    if not load_generated("evals", op["id"]):
        out.append(f"evals/{op['id']}: no file, so no eval bar and no move marks: run position-evals.py "
                   f"(generate.py runs it with the rest)")
    if op.get("section") == "traps":
        return out
    learner = chess.WHITE if op["orientation"] == "white" else chess.BLACK
    taught, ends = set(), []
    for line in with_deep_line(op):
        board = chess.Board()
        for san in line["moves"].split():
            if board.turn == learner:
                taught.add(board.epd())
            board.push_san(san)
    for prefix, entries in (op.get("branches") or {}).items():
        base = chess.Board()
        for san in prefix.split():
            base.push_san(san)
        if base.turn == learner:
            continue
        for br in entries:
            board = base.copy()
            for san in [br["san"]] + br.get("line", "").split():
                if board.turn == learner:
                    taught.add(board.epd())
                board.push_san(san)
            if br.get("line") and board.turn == learner:
                ends.append((base, br, board.epd()))
    for item in (load_generated("sidelines", op["id"]) or {}).get("sidelines", []):
        board = chess.Board()
        for san in (item["moves"] + " " + item["reply"] + " " + item.get("line", "")).split():
            if board.turn == learner:
                taught.add(board.epd())
            board.push_san(san)
    for base, br, end in ends:
        if end not in taught:
            out.append(f"{op['id']}: the deviation {san_with_number(base, br['san'])} ends its line on the "
                       f"opponent's move, at a position the course never teaches: add the learner's reply, "
                       f"or end the line a move earlier")
    return out


def marked_learner_moves(op, lines):
    """A chapter move of the learner's that the eval bar marks an inaccuracy or a blunder.

    Learn draws the mark on the board beside the note telling the learner to play the move, so the
    note has to say why (the move order it buys, the trap it sets), or the chapter plays another
    move. A note that answers it names the engine's view ("the engine prefers 3.e4 by half a
    pawn; the course plays 3.Bf4 because..."), and that silences the warning. Book moves carry no
    inaccuracy mark (book.py), so what is left here is a real choice. A
    trap course is left out: its bait (2.Qh5, the Englund's 1...e5) is dubious on purpose and its
    notes say so."""
    out = []
    for line in lines if op.get("section") != "traps" else []:
        side = (line.get("side") or op["orientation"])[0]
        for ply in line["plies"][1:]:
            if ply["turn"] == side and ply.get("mark") in ("inaccuracy", "blunder") and \
                    "engine" not in (ply.get("note") or ""):
                out.append(f"{op['id']}: chapter '{line.get('slug') or line['name']}' marks the learner's "
                           f"{ply['num']} {'?!' if ply['mark'] == 'inaccuracy' else '??'}: say in its note why "
                           f"the course plays it, or play another move")
    if op.get("section") == "traps":
        learner = chess.WHITE if op["orientation"] == "white" else chess.BLACK
        asks = 0
        for prefix in op.get("branches") or {}:
            board = chess.Board()
            for san in prefix.split():
                board.push_san(san)
            asks += board.turn != learner
        if not asks:
            out.append(f"{op['id']}: a trap course with no opponent deviation, so its quiz only asks the "
                       f"moves Learn already taught: add the replies that dodge the trap")
    return out


def build_openings(games, evals):
    errors = []
    warnings = []
    out = []
    written = placed = 0
    for op in load():
        notes = NoteIndex(op["id"], errors)
        branches = BranchIndex(op, errors, notes, evals)
        lines = with_deep_line(op)
        if op["id"] in PORTED:
            errors.extend(slug_errors(op["id"], lines))
            warnings.extend(course_gaps(op))
            unit_errors, unit_warnings = unit_gaps(op, lines)
            errors.extend(unit_errors)
            warnings.extend(unit_warnings)
        record = {k: v for k, v in op.items() if k not in ("deep", "branches", "games")}
        record["lines"] = [build_line(op["id"], i, line, errors, branches, notes, evals)
                           for i, line in enumerate(lines)]
        if branches.sets:
            record["branchsets"] = branches.sets
        coaching = build_coaching(op, errors, evals)
        if coaching:
            record["coaching"] = coaching
        club = build_club(record, errors, warnings)
        if club:
            record["club"] = club
        if op["id"] in PORTED:
            warnings.extend(marked_learner_moves(op, record["lines"]))
        errors.extend(branches.unused(op["id"]))
        warnings.extend(branches.dead(op["id"]))
        # After the lines, because a deviation's positions are only built when a
        # line reaches the position the set hangs off.
        warnings.extend(notes.unplaced(op["id"]))
        written += len(notes.notes)
        placed += len(notes.used)
        games.extend(build_game(op["id"], i, g, errors, evals)
                     for i, g in enumerate(op.get("games") or []))
        out.append(record)

    if errors:
        # Every error is printed before stopping, so one run shows an author every
        # problem rather than one per rebuild. Stopping matters: build_line breaks
        # out of a bad line, so continuing would write a silently truncated line
        # out as though it were the whole of it.
        print("=== CONTENT ERRORS ===")
        for e in errors:
            print(" ", e)
        raise SystemExit(f"{len(errors)} content error(s) — nothing written")
    print("All moves legal, and every capture, check and mate marker true.")
    for w in warnings:
        print("  warning:", w)

    total = missing = 0
    for op in out:
        for line in op["lines"]:
            for p in line["plies"][1:]:
                total += 1
                if not p["note"]:
                    missing += 1
                    print("  no note:", op["id"], "|", line["name"], "|", p["num"])
    print(f"{total} moves, {missing} without commentary")
    if written:
        print(f"{placed} of {written} personal notes attached to a position")
    evals.report()
    return out


def build_game(op_id, index, game, errors, evals):
    """Replay an annotated game into the same ply shape a line uses.

    Without engine intel, deliberately. intel.py is calibrated for openings --
    its idea of a key square is the centre -- so it would caption the middle of a
    mating attack with "controls d5". A game is annotated by its author or not at
    all.
    """
    board = chess.Board()
    plies = [{
        "san": "", "fen": board_array(board), "from": None, "to": None,
        "note": game.get("note", ""), "num": "", "turn": "w",
    }]
    sacs, books = [False], [False]
    where = f"{op_id} / game '{game['id']}'"
    evals.attach(op_id, board, plies[0], f"{where} / the starting position", game["id"])
    for i, san in enumerate(game["moves"].split()):
        try:
            move = board.parse_san(san)
        except Exception as e:
            errors.append(f"{op_id} / game {index} '{game['id']}' / ply {i + 1} '{san}': {e}")
            break
        claim = san_overclaim(board, move, san)
        if claim:
            errors.append(f"{op_id} / game {index} '{game['id']}' / ply {i + 1} '{san}': {claim}")
        # The position before the move ships its legal moves: the trainer's
        # guess-the-move mode takes the learner's attempt on this board.
        plies[i]["legal"] = packed_legal(board)
        mover = "w" if board.turn == chess.WHITE else "b"
        sacs.append(sacrifice(board, move))
        books.append(evals.book(op_id, board, san))
        board.push(move)
        ply = i + 1
        plies.append({
            "san": san, "fen": board_array(board),
            "from": chess.square_name(move.from_square),
            "to": chess.square_name(move.to_square),
            "note": game.get("notes", {}).get(ply),
            "num": f"{(ply + 1) // 2}.{'' if mover == 'w' else '..'}{san}",
            "turn": mover, "check": board.is_check(),
        })
        evals.attach(op_id, board, plies[-1], f"{where} / ply {ply} {san}", game["id"])
    classify(plies, sacs, book=books)
    record = {k: game[k] for k in ("id", "name", "tier", "note") if k in game}
    record["op"] = op_id
    record["plies"] = plies
    return record


def build_structures(openings, errors):
    """Turn each authored structure into a renderable card.

    `openings` is the already-built catalogue, because the list of openings that
    reach a structure is derived from the lines pointing at it. A structure that
    named its own openings would go stale the first time a line moved.
    """
    known = {s["id"] for s in STRUCTURES}
    if len(known) != len(STRUCTURES):
        errors.append("structures.py: two structures share an id")

    reached = {}
    for op in openings:
        for line in op["lines"]:
            sid = (line.get("plan") or {}).get("structure")
            if not sid:
                continue        # not every line ends in a nameable structure
            if sid not in known:
                errors.append(f"{op['id']} / line '{line['name']}': plan points at "
                              f"unknown structure '{sid}'")
                continue
            reached.setdefault(sid, []).append(
                {"id": op["id"], "name": op["name"], "line": line["name"]})

    out = []
    for s in STRUCTURES:
        record = {k: v for k, v in s.items() if k != "fen"}
        try:
            # Not required to be a fully legal game position: a structure may be
            # an idealised skeleton, and only the board matters here.
            board = chess.Board(s["fen"])
        except Exception as e:
            errors.append(f"structure '{s['id']}': bad fen: {e}")
            continue
        if s.get("tier") and s["tier"] not in TIERS:
            errors.append(f"structure '{s['id']}': tier {s['tier']!r} is not one of {TIERS}")
        record["board"] = board_array(board)
        record["openings"] = reached.get(s["id"], [])
        # A warning, not an error: a structure is worth shipping as reference
        # before the openings that reach it have plan cards pointing at it.
        if not record["openings"]:
            print(f"  structure '{s['id']}': no line points here yet "
                  f"(reference only until one does)")
        out.append(record)
    return out


# A trap belongs to a course once the course follows it this many plies in. The first four are a
# whole family's (1.e4 e5 2.Nf3 Nc6 begins the Ruy, the Italian and the Scotch alike), so a trap
# the course has left by then is a neighbour's, not this course's.
TRAP_REACH = 5


def position_key(ply):
    """A ply's position the way the trainer keys one: the board, then who is to move."""
    to_move = "w" if not ply["san"] else ("b" if ply["turn"] == "w" else "w")
    return ply["fen"] + to_move


def chapter_positions(record):
    """Every position each chapter reaches, by slug, and those of sidelines no chapter owns.

    A chapter owns the deviations off its moves and the sidelines that leave it. A deviation with
    no continuation is left out: it names another opening ("3.Bc4, the Italian") and stops there,
    so the course teaches nothing past it.
    """
    sets = record.get("branchsets") or []
    chapters = {}
    for line in record["lines"]:
        keys = chapters.setdefault(line["slug"], set())
        for p in line["plies"]:
            keys.add(position_key(p))
            for br in sets[p["bx"]] if p.get("bx") is not None else []:
                if len(br["plies"]) > 1:
                    keys.update(position_key(bp) for bp in br["plies"])
    loose = set()
    for item in ((record.get("coaching") or {}).get("sidelines") or {}).get("items", []):
        if item.get("line"):
            keys = {position_key(p) for p in item["line"]["plies"]}
            chapters.get(item.get("chapter"), loose).update(keys)
    return chapters, loose


def trap_reach(trap, keys):
    """How many plies into the trap `keys` follows it, on whichever of its lines goes deepest.

    By position, so a course that gets there by another move order still counts."""
    return max((i for line in trap["lines"] for i, p in enumerate(line["plies"])
                if position_key(p) in keys), default=0)


def trap_moment(trap):
    """The trap's critical position: where its lines part, one springing it, one stepping round."""
    lines = [line["plies"] for line in trap["lines"]]
    k = 0
    while all(len(plies) > k + 1 for plies in lines) and len({plies[k + 1]["san"] for plies in lines}) == 1:
        k += 1
    p = lines[0][k]
    return {key: p[key] for key in ("fen", "from", "to", "num", "turn")}


def relate_traps(records):
    """Hang each trap course off the repertoire courses it happens in, and point back.

    A course gets `traps`: the ones it plays from the same side are to set, the others to watch
    for. Each names the chapter that follows it deepest (where its chip goes), the trap course's
    first chapter taught from the course's side, and the course's sideline that leaves on its
    road when there is one. The trap course gets `partOf`, and that sideline row gets `trap`.
    Derived, never authored: a course or trap that gains a line moves the links with it.
    """
    traps = [r for r in records if r["section"] == "traps"]
    for course in records:
        if course["section"] == "traps":
            continue
        chapters, loose = chapter_positions(course)
        everything = loose.union(*chapters.values())
        order = list(chapters)
        sidelines = ((course.get("coaching") or {}).get("sidelines") or {}).get("items", [])
        found = []
        for trap in traps:
            if trap_reach(trap, everything) < TRAP_REACH:
                continue
            reach = {slug: trap_reach(trap, keys) for slug, keys in chapters.items()}
            # On a tie, the chapter whose own moves go deeper: the deviation it shares with the
            # others hangs off every line that passes that position.
            own = {line["slug"]: trap_reach(trap, {position_key(p) for p in line["plies"]})
                   for line in course["lines"]}
            chapter = max(order, key=lambda slug: (reach[slug], own[slug], -order.index(slug)))
            on_road = {position_key(p) for line in trap["lines"] for p in line["plies"]}
            leaving = [s for s in sidelines if s.get("line")
                       and position_key(s["line"]["plies"][s["line"]["start"] + 1]) in on_road]
            sideline = max(leaving, key=lambda s: s["line"]["start"], default=None)
            if sideline and "trap" not in sideline:
                sideline["trap"] = trap["id"]
            learn = next((line["slug"] for line in trap["lines"]
                          if line.get("side", trap["orientation"]) == course["orientation"]), None)
            entry = {"id": trap["id"], "name": trap["name"],
                     "group": "set" if trap["orientation"] == course["orientation"] else "watch",
                     "chapter": chapter, "reach": reach[chapter], "moment": trap_moment(trap)}
            if learn:
                entry["learn"] = learn
            if sideline:
                entry["sideline"] = sideline["slug"]
            found.append(entry)
            trap.setdefault("partOf", []).append(course["id"])
        if found:
            course["traps"] = sorted(found, key=lambda t: (t["group"] != "set", order.index(t["chapter"])))


# The dataset spells American; the courses ("Caro-Kann Defence") don't.
HOUSE_SPELLING = ((re.compile(r"\bDefense(s?)\b"), r"Defence\1"), (re.compile(r"\bCenter\b"), "Centre"))


def load_opening_names():
    """Lichess's opening names (opening-names.py), keyed as the trainer keys a position.

    The board and who is to move, without castling rights: a name belongs to the arrangement of
    the pieces, and the trainer's key is what every ply can be matched on. Each keeps the
    dataset's move order, for name_positions to tell its own way in from a transposition."""
    with open(OPENING_NAMES, encoding="utf-8") as f:
        positions = json.load(f)["positions"]
    out = {}
    for epd, (eco, name, pgn) in positions.items():
        board = chess.Board(epd + " 0 1")
        for pattern, word in HOUSE_SPELLING:
            name = pattern.sub(word, name)
        out.setdefault(board_array(board) + ("w" if board.turn == chess.WHITE else "b"), (eco, name, pgn))
    return out


def dataset_parent(pgn):
    """The position a dataset line names its last position from, keyed as the trainer keys one."""
    board = chess.Board()
    sans = [t for t in pgn.split() if not t[0].isdigit()]
    for san in sans[:-1]:
        board.push_san(san)
    return board_array(board) + ("w" if board.turn == chess.WHITE else "b")


def name_positions(record, named):
    """Give every position the course shows its opening's name: `nm` on the ply, indexing the
    course's `names` ([eco, name]).

    A position the dataset doesn't name takes the name of the deepest named one before it, so a
    line that leaves the books stays the variation it left. So does a position the line reaches
    by transposition into another opening: the London's 3...cxd4 4.exd4 is, by position, the
    Caro-Kann Exchange with 4.Bf4, which tells a London player nothing. A transposition within
    the same opening (the part of the name before the colon) still takes the deeper name.

    Settled once per position, the chapters first, then their deviations, then the sidelines, so a
    transposition reads the same wherever the learner meets it and a chapter's own moves decide
    what its positions are called."""
    names, index, settled = [], {}, {}
    sets = record.get("branchsets") or []

    def name_of(key, parent, before):
        entry = named.get(key)
        if not entry:
            return before
        eco, name, pgn = entry
        if before and name.split(":")[0] != before[1].split(":")[0] and dataset_parent(pgn) != parent:
            return before
        return eco, name

    def walk(plies, parent, before, deviations):
        for p in plies:
            key = position_key(p)
            if key not in settled:
                settled[key] = name_of(key, parent, before)
            parent, before = key, settled[key]
            if before:
                if before not in index:
                    index[before] = len(names)
                    names.append(list(before))
                p["nm"] = index[before]
            if p.get("bx") is not None:
                deviations.extend((br["plies"], key, before) for br in sets[p["bx"]])

    deviations = []
    for line in record["lines"]:
        walk(line["plies"], None, None, deviations)
    for plies, parent, before in deviations:
        walk(plies, parent, before, [])
    for item in ((record.get("coaching") or {}).get("sidelines") or {}).get("items", []):
        if item.get("line"):
            walk(item["line"]["plies"], None, None, [])
    if names:
        record["names"] = names


def feedback_level(line):
    """How sharp the drill's feedback can be for this built line, 0..2.

    The same vocabulary drill.js uses: 2 when deviations are written (`bx`),
    1 when the legal-move list shipped, 0 otherwise. Computed here because the
    web app's nav renders the badge from the catalog, without ever loading the
    opening's own payload.
    """
    if any("bx" in p for p in line["plies"]):
        return 2
    if any("legal" in p for p in line["plies"]):
        return 1
    return 0


def emit_files():
    """Everything --emit produces, as {relative path: text}.

    The JSON the app under web/ reads at build time, filtered to PORTED, so
    the site ships an opening only once its lines have slugs.

    catalog.json exists so the nav, home page and sitemap never load a full
    opening: it carries the summaries, the section list and the engine meta, and
    an opening is only as Coached as its weakest line, so the badge level is the
    minimum over them.
    """
    games = []
    errors = []
    evals = EvalIndex(errors)
    openings = build_openings(games, evals)
    structures = build_structures(openings, errors)
    if errors:
        print("=== CONTENT ERRORS ===")
        for e in errors:
            print(" ", e)
        raise SystemExit(f"{len(errors)} content error(s) — nothing written")

    ported = [op for op in openings if op["id"] in PORTED]
    ported_games = [g for g in games if g["op"] in PORTED]
    # Among the ported only, so a link never names a course the site has no page for.
    relate_traps(ported)
    named = load_opening_names()
    for op in ported:
        name_positions(op, named)

    def line_summary(line):
        out = {"slug": line["slug"], "name": line["name"], "note": line["note"],
               "moveCount": len(line["plies"]) - 1}
        for key in ("tier", "side"):
            if line.get(key):
                out[key] = line[key]
        return out

    def brief(record, keys):
        return {k: record[k] for k in keys if record.get(k)}

    catalog = {
        "sections": SECTIONS,
        "engine": {"name": evals.engine, "depth": evals.depth,
                   "generated": evals.generated},
        "openings": [{
            **brief(op, ("id", "name", "eco", "section", "orientation",
                         "tagline", "level")),
            "feedback": min(feedback_level(line) for line in op["lines"]),
            "deviations": sum(len(s) for s in op.get("branchsets", [])),
            "lines": [line_summary(line) for line in op["lines"]],
        } for op in ported],
        "structures": [brief(s, ("id", "name", "tier")) for s in structures],
        "games": [brief(g, ("id", "name", "op", "tier")) for g in ported_games],
    }

    compact = lambda o: json.dumps(o, separators=(",", ":"))
    with open(PRIMER, encoding="utf-8") as f:
        primer = f.read()
    files = {"catalog.json": compact(catalog),
             # The front page's prose, authored as HTML in src/content/.
             "primer.html": primer}
    # The lesson is derived from the authored theory here, at emit time: it is
    # presentation, so it ships in the JSON and is never stored in the content
    # modules it was cut from.
    raw = {op["id"]: op for op in load()}
    for op in ported:
        lesson, found, on_board = build_lesson(
            op["id"], op["theory"],
            [line["moves"] for line in with_deep_line(raw[op["id"]])],
            lambda message: print("  lesson:", message))
        print(f"  lesson: {op['id']}: {on_board} of {found} notation runs on a board")
        course = {k: v for k, v in op.items() if k not in ("coaching", "club")}
        files[f"openings/{op['id']}.json"] = compact({**course, "lesson": lesson})
        if op.get("coaching"):
            files[f"coaching/{op['id']}.json"] = compact(op["coaching"])
        # Its own file, not coaching/: that file is what switches the engine view on.
        if op.get("club"):
            files[f"club/{op['id']}.json"] = compact(op["club"])
    # Structures are shared reference content, so all of them ship — but the
    # derived back-references must only name openings the new site has pages
    # for, or the structure card would link into a 404.
    files["structures.json"] = compact([
        {**s, "openings": [o for o in s["openings"] if o["id"] in PORTED]}
        for s in structures])
    for g in ported_games:
        files[f"games/{g['id']}.json"] = compact(g)
    return files


def emit(outdir):
    """Write web/content/ fresh.

    The directory is generated and gitignored, so it is cleared first: an
    opening dropped from PORTED must take its file with it, not linger for the
    web build to find.
    """
    if os.path.isdir(outdir):
        shutil.rmtree(outdir)
    for name, text in emit_files().items():
        path = os.path.join(outdir, name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        print(f"wrote {os.path.join('web', 'content', name)}", len(text) // 1024, "KB")


def main():
    emit(WEB_CONTENT)


if __name__ == "__main__":
    main()
