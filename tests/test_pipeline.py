"""The course pipeline's checks that need no engine and no network, on small made-up courses.

bands.py, shares.py, verify-lines.py and trap-scan.py's own-course bar live with the skill
(.claude/skills/opening-research/scripts/); these pin down their rules so a later edit to one
cannot quietly loosen it.

Run from the repo root:  python3 -m unittest discover tests
"""
import importlib.util
import os
import sys
import unittest
from collections import Counter

import chess

SCRIPTS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                       ".claude", "skills", "opening-research", "scripts")
sys.path.insert(0, SCRIPTS)


def script(name):
    spec = importlib.util.spec_from_file_location(name.replace("-", "_"), os.path.join(SCRIPTS, f"{name}.py"))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


import _course  # noqa: E402

bands = script("bands")
shares = script("shares")
sidelines = script("sidelines")
trap_scan = script("trap-scan")
verify_lines = script("verify-lines")


def board(moves):
    b = chess.Board()
    for san in moves.split():
        b.push_san(san)
    return b


def course(moves, notes=None, plan=None, branches=None):
    line = {"name": "main", "slug": "main", "moves": moves, "notes": notes or {}}
    if plan:
        line["plan"] = plan
    return {"id": "test", "orientation": "white", "lines": [line], "deep": {"moves": "e4", "notes": {}},
            "branches": branches or {}}


class Bands(unittest.TestCase):
    def scores(self, before, after):
        return {board("e4 e5 Nf3").epd(): before, board("e4 e5 Nf3 f6").epd(): after}

    def entry(self, severity):
        return course("e4 e5 Nf3 Nc6", branches={"e4 e5 Nf3": [{"san": "f6", "severity": severity}]})

    def test_the_cost_is_read_from_the_movers_side(self):
        # Black's move: White's score going up by 60 costs Black 60, an inaccuracy.
        off, _ = bands.off_bands(self.entry("playable"), self.scores(30, 90))
        self.assertEqual([(row[1], row[2], row[3]) for row in off], [("playable", 60, "inaccuracy")])
        self.assertEqual(bands.off_bands(self.entry("inaccuracy"), self.scores(30, 90))[0], [])

    def test_a_label_inside_its_band_passes(self):
        self.assertEqual(bands.off_bands(self.entry("playable"), self.scores(30, 70))[0], [])
        self.assertEqual(bands.off_bands(self.entry("blunder"), self.scores(30, 400))[0], [])

    def test_a_lost_position_takes_only_blunders(self):
        # Black already 300cp down: a 100cp slip is no inaccuracy mark, so `playable` stands.
        self.assertEqual(bands.off_bands(self.entry("playable"), self.scores(300, 400))[0], [])

    def test_an_unscored_entry_is_counted_not_judged(self):
        off, unscored = bands.off_bands(self.entry("blunder"), {})
        self.assertEqual((off, unscored), ([], ["2...f6"]))


class Shares(unittest.TestCase):
    def club(self, games):
        return {board("e4 e5 Nf3").epd(): Counter({"Nc6": games * 6 // 10, "d6": games - games * 6 // 10})}

    def test_a_share_needs_the_floor_of_games(self):
        op = course("e4 e5 Nf3 Nc6", notes={4: "Six club players in ten defend the pawn with the knight."})
        rows = shares.thin_shares(op, self.club(40))
        self.assertEqual([(r[0], r[1], r[2]) for r in rows], [("line 0 note 4", "Six club players in ten", 40)])
        self.assertEqual(shares.thin_shares(op, self.club(60)), [])

    def test_the_share_words(self):
        for text in ("one club player in six", "half of club players", "a third of club players", "30% of club games"):
            self.assertTrue(shares.SHARE.search(text), text)
        for text in ("one move in particular", "the third rank"):
            self.assertFalse(shares.SHARE.search(text), text)

    def test_a_sentence_with_no_moves_points_back_at_the_moves_before_it(self):
        op = course("e4 e5 Nf3 Nc6")
        op["theory"] = {"traps": ["1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4 4.Nxe5 Qg5 5.Nxf7. A third of club players fall into it."]}
        busy = {board("e4 e5 Nf3 Nc6 Bc4").epd(): Counter({"Nd4": 30, "Nf6": 70})}
        self.assertEqual(shares.thin_shares(op, busy), [])
        self.assertEqual(len(shares.thin_shares(op, {})), 1)

    def test_a_sentence_about_the_masters_is_not_a_club_share(self):
        op = course("e4 e5 Nf3 Nc6", notes={4: "Half of the masters' games, and half of club players, go here."})
        self.assertEqual(shares.thin_shares(op, self.club(10)), [])


class ImpliedMonth(unittest.TestCase):
    def month(self, committed):
        original = _course.generated
        _course.generated = lambda folder, op_id: committed
        try:
            return _course.implied_month("test")
        finally:
            _course.generated = original

    def test_a_club_file_without_a_window_reads_the_month_it_names(self):
        self.assertEqual(self.month({"source": "Lichess rated games, October 2026", "generated": "2026-11-25"}),
                         "2026-10")
        self.assertEqual(self.month({"source": "Lichess", "generated": "2027-01-04"}), "2026-12")

    def test_a_file_with_a_window_or_none_at_all_is_left_to_club_window(self):
        self.assertIsNone(self.month({"source": "Lichess rated games, November 2026", "window": ["2026-11", "2026-11"]}))
        self.assertIsNone(self.month(None))


class Sequences(unittest.TestCase):
    def candidate(self, path, san):
        before = board(path)
        after = before.copy()
        after.push_san(san)
        return {"epd": before.epd(), "path": path.split(), "san": san, "after": after.epd(), "mover": before.turn}

    def test_a_mistake_past_another_by_the_same_side_is_a_sequence(self):
        first = self.candidate("e4 e5 Nf3", "f6")
        second = self.candidate("e4 e5 Nf3 f6 Nxe5", "fxe5")
        alone = self.candidate("e4 c5 Nf3", "e5")
        found = trap_scan.sequences([first, second, alone])
        self.assertEqual([label for _, label in found[id(first)]], ["3...fxe5"])
        self.assertEqual([label for _, label in found[id(second)]], ["2...f6"])
        self.assertNotIn(id(alone), found)

    def test_mistakes_by_the_two_sides_are_not_a_sequence(self):
        theirs = self.candidate("e4 e5 Nf3", "f6")
        yours = self.candidate("e4 e5 Nf3 f6", "Bc4")
        self.assertEqual(trap_scan.sequences([theirs, yours]), {})


class Lines(unittest.TestCase):
    def read(self, text, score):
        op = course("e4 e5 Nf3 Nc6 Bc4 Nd4", plan={"next": [text]})
        return verify_lines.read(op, lambda b: (score, None))

    def test_a_claim_the_eval_does_not_support_is_doubted(self):
        _, claims = self.read("4.Nxe5 wins a pawn.", -80)
        self.assertEqual([(c["claim"], c["status"]) for c in claims], [("4.Nxe5", "doubt")])
        _, claims = self.read("4.Nxe5 wins a pawn.", 120)
        self.assertEqual(claims[0]["status"], "ok")

    def test_the_claimant_is_the_side_the_sentence_names(self):
        _, claims = self.read("After 4.Nxe5 Qg5 Black wins a piece.", 200)
        self.assertEqual((claims[0]["claim"], claims[0]["ev"]), ("4...Qg5", -200))

    def test_a_pawn_claim_is_doubted_only_when_the_eval_turns_it_over(self):
        self.assertEqual(self.read("4.Nxe5 wins a pawn.", 20)[1][0]["status"], "ok")
        self.assertEqual(self.read("4.Nxe5 wins a piece.", 20)[1][0]["status"], "doubt")

    def test_a_move_written_as_a_mistake_hands_the_claim_to_the_other_side(self):
        after = board("e4 e5 Nf3 Nc6 Bc4 Nd4 Nxe5 Qg5")
        self.assertEqual(verify_lines.claimant("4...Qg5?? is ", after, chess.WHITE), chess.WHITE)
        self.assertEqual(verify_lines.claimant("4...Qg5 and ", after, chess.WHITE), chess.BLACK)

    def test_winning_material_back_only_has_to_hold(self):
        _, claims = self.read("4.Nxe5 wins the pawn back.", -80)
        self.assertEqual(claims[0]["status"], "ok")

    def test_a_negated_claim_is_not_a_claim(self):
        self.assertEqual(self.read("4.Nxe5 does not win a pawn.", -80)[1], [])

    def test_a_line_that_breaks_off_is_reported(self):
        broken, _ = self.read("4.Nxe5 Qg5 5.Bxf7+ Ke7 Qxd8.", 0)
        self.assertEqual([token for _, token, _ in broken], ["Qxd8"])
        self.assertEqual(self.read("4.Nxe5 Qg5 5.Bxf7+ Ke7.", 0)[0], [])


class SidelineSlugs(unittest.TestCase):
    """A sideline slug is a learner's progress key: a rebuild never moves one to another position."""

    def rebuild(self, old, made):
        """sidelines.py's slugging for `made`, a list of (moves, reply) in the order a build finds
        them, or (moves, reply, road) for one found by `moves` and stored on the course's `road`."""
        slugs, items, roads = sidelines.Slugs(old), [], {}
        for moves, reply, *road in made:
            item = {"moves": moves, "reply": reply}
            item["slug"] = slugs.of(item, board(moves))
            items.append(item)
            if road:
                roads[board(road[0]).epd()] = road[0].split()
        sidelines.on_roads(items, roads)
        return {"sidelines": items, "retired": slugs.retired(items)}

    def slugs(self, body):
        return {(it["moves"], it["reply"]): it["slug"] for it in body["sidelines"]}

    def test_a_position_keeps_its_slug_whatever_order_the_build_finds_it_in(self):
        first = self.rebuild(None, [("d4 d5 Bf4", "e5"), ("d4 c5 d5", "e5")])
        self.assertEqual(self.slugs(first), {("d4 d5 Bf4", "e5"): "leaves-2-e5", ("d4 c5 d5", "e5"): "leaves-2-e5-2"})
        again = self.rebuild(first, [("d4 c5 d5", "e5"), ("d4 d5 Bf4", "e5")])
        self.assertEqual(self.slugs(again), self.slugs(first))

    def test_a_gone_position_retires_its_slug_and_no_new_position_takes_it(self):
        first = self.rebuild(None, [("d4 d5 Bf4", "e5")])
        second = self.rebuild(first, [("d4 e6 Bf4", "e5")])
        self.assertEqual(self.slugs(second), {("d4 e6 Bf4", "e5"): "leaves-2-e5-2"})
        self.assertEqual(second["retired"], [{"slug": "leaves-2-e5", "moves": "d4 d5 Bf4", "reply": "e5"}])

    def test_a_retired_slug_stays_retired_and_comes_back_only_with_its_own_position(self):
        first = self.rebuild(None, [("d4 d5 Bf4", "e5")])
        second = self.rebuild(first, [])
        third = self.rebuild(second, [("d4 c5 d5", "e5")])
        self.assertEqual(self.slugs(third), {("d4 c5 d5", "e5"): "leaves-2-e5-2"})
        self.assertEqual([r["slug"] for r in third["retired"]], ["leaves-2-e5"])
        back = self.rebuild(third, [("d4 c5 d5", "e5"), ("d4 d5 Bf4", "e5")])
        self.assertEqual(self.slugs(back)[("d4 d5 Bf4", "e5")], "leaves-2-e5")
        self.assertEqual(back["retired"], [])

    def test_a_position_found_by_another_road_keeps_its_slug(self):
        """The file stores the course's road to a sideline; a build may reach it another way first."""
        found = [("d4 Nf6 Bf4 d5 e3", "c5", "d4 d5 Bf4 Nf6 e3")]
        first = self.rebuild(None, found)
        runs = [first]
        for _ in range(3):
            runs.append(self.rebuild(runs[-1], found))
        for again in runs[1:]:
            self.assertEqual(again, first)
        self.assertEqual(self.slugs(first), {("d4 d5 Bf4 Nf6 e3", "c5"): "leaves-3-c5"})

    def test_two_positions_found_by_other_roads_never_swap(self):
        found = [("d4 Nf6 Bf4 d5 e3", "c5", "d4 d5 Bf4 Nf6 e3"),
                 ("d4 e6 Bf4 d5 e3", "c5", "d4 d5 Bf4 e6 e3")]
        first = self.rebuild(None, found)
        again = self.rebuild(first, list(reversed(found)))
        self.assertEqual(self.slugs(again), self.slugs(first))
        self.assertEqual(again["retired"], [])

    def test_a_slug_retired_beside_a_live_one_for_the_same_position_is_never_handed_out(self):
        """A file can hold one position under a live slug and a retired one (Slav, #95)."""
        old = {"sidelines": [{"slug": "leaves-2-e5-2", "moves": "d4 d5 Bf4", "reply": "e5"}],
               "retired": [{"slug": "leaves-2-e5", "moves": "d4 d5 Bf4", "reply": "e5"}]}
        again = self.rebuild(old, [("d4 d5 Bf4", "e5"), ("d4 c5 d5", "e5")])
        self.assertEqual(self.slugs(again), {("d4 d5 Bf4", "e5"): "leaves-2-e5-2", ("d4 c5 d5", "e5"): "leaves-2-e5-3"})
        self.assertEqual(again["retired"], old["retired"])

    def test_a_road_that_changes_between_builds_keeps_its_slug(self):
        """London #88: the rebuilt course reaches the same position by another move order."""
        old = {"sidelines": [{"slug": "leaves-3-nbd7-2", "moves": "d4 Nf6 Bf4 d6 e3", "reply": "Nbd7"}]}
        again = self.rebuild(old, [("d4 d6 Bf4 Nf6 e3", "Nbd7")])
        self.assertEqual(self.slugs(again), {("d4 d6 Bf4 Nf6 e3", "Nbd7"): "leaves-3-nbd7-2"})
        self.assertEqual(again["retired"], [])

    def test_a_position_with_two_slugs_comes_back_with_the_one_it_last_had(self):
        old = {"sidelines": [{"slug": "leaves-2-e5-2", "moves": "d4 d5 Bf4", "reply": "e5"}],
               "retired": [{"slug": "leaves-2-e5", "moves": "d4 d5 Bf4", "reply": "e5"}]}
        gone = self.rebuild(old, [])
        self.assertEqual([r["slug"] for r in gone["retired"]], ["leaves-2-e5-2", "leaves-2-e5"])
        back = self.rebuild(gone, [("d4 d5 Bf4", "e5")])
        self.assertEqual(self.slugs(back), {("d4 d5 Bf4", "e5"): "leaves-2-e5-2"})
        self.assertEqual([r["slug"] for r in back["retired"]], ["leaves-2-e5"])


if __name__ == "__main__":
    unittest.main()


class SharedCache(unittest.TestCase):
    """Course builds run side by side and keep the same engine caches: a write must not drop
    the scores another build saved after this one read the file."""

    def test_a_write_keeps_what_another_job_saved_since(self):
        import json
        import tempfile
        from _engine import save_cache
        with tempfile.TemporaryDirectory() as tmp:
            path = os.path.join(tmp, "cache.json")
            mine, theirs = {}, {}
            save_cache(path, mine)
            theirs["b|20"] = {"v": 12}
            save_cache(path, theirs)
            mine["a|20"] = {"v": -30}
            save_cache(path, mine)
            with open(path, encoding="utf-8") as f:
                self.assertEqual(json.load(f), {"a|20": {"v": -30}, "b|20": {"v": 12}})
