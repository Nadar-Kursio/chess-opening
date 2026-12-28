#!/usr/bin/env python3
"""Every gate a course has to pass that needs no engine, in one table for the PR.

    .venv/bin/python3 .claude/skills/opening-research/scripts/check.py carokann
    .venv/bin/python3 .claude/skills/opening-research/scripts/check.py carokann --markdown   # paste into the PR

Runs, from the worktree root, the scripts each new-course step asks for and reads their verdicts,
so nothing is left to remember at the end:

  build          src/build.py's warnings that name this course, and its moves without a note
  notes          verify-notes.py: note keys outside their line
  prose          verify-prose.py --check: claims the board, the evals or the record contradict
  lines          verify-lines.py --cached: lines in the prose that break off (FAIL), and claims to
                 win something the engine doubts or nobody has scored (look; run verify-lines.py)
  shares         shares.py: club shares quoted from under 50 club games
  bands          bands.py: authored severities off marks.py's bands on the shipped evals (FAIL past
                 30cp of depth noise, look within it)
  overlap        overlap.py: unexplained conflicts with other courses
  coverage       coverage.py --reach 1: GAPS, replies covered, book end
  mistakes       learner-mistakes.py: common club mistakes on the learner's side, unanswered
  generated      generate.py --status --recorded: a generated file older than the content, whatever
                 arguments (--threads 1) it was made with
  crosscheck     .engine/crosscheck/<id>.txt: CONFIRMED rows to read, positions left unchecked
  traps          .engine/trapscan/<id>.txt: NEW candidates that clear the own-course bar or
                 that the course does not punish yet; ones that extend a trap course are counted;
                 a scan stopped part way (PARTIAL) says how far it got
  narration      n/a: recording is off (trainer/scripts/narrate.ts), so it never holds an edit back

A row is `ok`, `look` (something to read and answer in the PR, not necessarily to change) or
`FAIL`. It exits 1 on any FAIL, and a check that crashes or prints no verdict is a FAIL, never a
quiet `ok`. A trap course skips the rows that need club data. About a minute from a warm cache,
most of it the build; but coverage, the learner's mistakes and the shares ask the Lichess explorer
about any position not cached yet, on the box-wide queue, and that has taken half an hour while
another course was generating. `--offline` never asks: a row that would have to reads `look` and
says so. A course whose club file has no `window` (made before windows were recorded) is checked
against the month its `source` names, passed to every script as CLUB_MONTHS; set CLUB_MONTHS
yourself to choose another.
"""
import argparse
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _course import implied_month, opening              # noqa: E402
from _engine import ROOT                                # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
PY = os.path.join(ROOT, ".venv", "bin", "python3")


OFFLINE = False
MONTH = {}


def run(*argv):
    env = {**os.environ, **({"LICHESS_OFFLINE": "1"} if OFFLINE else {}), **MONTH}
    out = subprocess.run([PY, *argv], cwd=ROOT, capture_output=True, text=True, env=env)
    return out.stdout + out.stderr, out.returncode


def broken(name, text):
    """A row for a check that stopped before its verdict: offline, or a crash."""
    if "offline (LICHESS_OFFLINE)" in text:
        return (name, "skipped: needs Lichess for positions not cached yet (run without --offline)", "look")
    last = [ln for ln in text.strip().splitlines() if ln.strip()][-1:] or ["no output"]
    return (name, f"crashed: {last[0].strip()[:150]}", "FAIL")


def script(name, *argv):
    return run(os.path.join(HERE, name), *argv)


def number(pattern, text, default=None):
    found = re.search(pattern, text, re.M)
    return int(found.group(1).replace(",", "")) if found else default


def traps_row(text):
    """The traps row from a trap-scan.py report; one cut short says how far it got, and is never `ok`."""
    loose = len(re.findall(r"\[hanging", text))
    partial = re.search(r"^PARTIAL: .*? after (\d+ of \d+) club moves scored", text, re.M)
    cut = f"PARTIAL scan, {partial.group(1)} club moves scored: " if partial else ""
    bar = re.search(r"^(?:PARTIAL )?(\d+) NEW, (\d+) of them clear the own-course bar.*?, "
                    r"(\d+) of those not punished.*?; (\d+) extend a trap course; (\d+) of the rest", text, re.M)
    if bar:
        new, own, bare, extends, unanswered = map(int, bar.groups())
        return ("traps", f"{cut}{own} NEW clear the own-course bar ({bare} not punished by the course yet), "
                f"{extends} extend a trap course, {new - own - extends} below the bar ({unanswered} not "
                f"punished with the engine's move), {loose} hanging pieces",
                "look" if partial or bare or unanswered else "ok")
    return ("traps", f"{text.count('[NEW')} NEW trap candidates (a report from before the "
            "own-course bar: rerun trap-scan.py)", "look")


def gates(op_id, trap):
    rows = []

    text, code = run(os.path.join("src", "build.py"))
    if code:
        rows.append(("build", "content errors: " + " ".join(text.split("=== CONTENT ERRORS ===")[-1].split())[:160],
                     "FAIL"))
    else:
        mine = re.compile(rf"^\s*warning: (?:[a-z]+/)?{re.escape(op_id)}\b")
        warns = [ln.strip()[len("warning: "):] for ln in text.splitlines() if mine.match(ln)]
        silent = sum(1 for ln in text.splitlines() if ln.strip().startswith(f"no note: {op_id} |"))
        detail = f"{len(warns)} warnings, {silent} moves without a note"
        if warns:
            detail += ": " + "; ".join(w[:90] for w in warns[:3]) + (" ..." if len(warns) > 3 else "")
        rows.append(("build", detail, "FAIL" if warns or silent else "ok"))

    text, code = script("verify-notes.py", op_id)
    stray = text.count("!! note")
    rows.append(broken("notes", text) if code else
                ("notes", f"{stray} note keys outside their line", "FAIL" if stray else "ok"))

    text, _ = script("verify-prose.py", op_id, "--check")
    failed = number(r"^(\d+) claim\(s\) failed", text, -1)
    allowed = number(r"(\d+) allowed by prose-allow", text, 0)
    rows.append(broken("prose", text) if failed < 0 else
                ("prose", f"{failed} claims failed" + (f", {allowed} allowed by prose-allow.json" if allowed else ""),
                 "FAIL" if failed else "ok"))

    text, code = script("verify-lines.py", op_id, "--cached")
    found = re.search(r"^(\d+) broken line\(s\).*?, (\d+) the engine doubts, (\d+) unscored", text, re.M)
    rows.append(broken("lines", text) if not found else
                ("lines", f"{found.group(1)} broken lines, {found.group(2)} claims to win something the engine doubts, "
                 f"{found.group(3)} unscored",
                 "FAIL" if int(found.group(1)) else "look" if any(int(n) for n in found.groups()) else "ok"))

    text, _ = script("bands.py", op_id)
    bands = re.search(r"^(\d+) of \d+ severities more than \d+cp off marks.py's bands, (\d+) within", text, re.M)
    rows.append(broken("bands", text) if not bands else
                ("bands", f"{bands.group(1)} severities off marks.py's bands past depth noise, {bands.group(2)} within "
                 "30cp of an edge" + "".join(f"; {' '.join(ln[3:].split(' costs ')[0].split())}"
                                              for ln in text.splitlines() if ln.startswith(("!!", "~ ")))[:200],
                 "FAIL" if int(bands.group(1)) else "look" if int(bands.group(2)) else "ok"))

    text, _ = script("overlap.py", op_id)
    unexplained = number(r"^(\d+) unexplained conflict", text, -1)
    rows.append(broken("overlap", text) if unexplained < 0 else
                ("overlap", f"{unexplained} unexplained conflicts", "FAIL" if unexplained else "ok"))

    if not trap:
        text, _ = script("coverage.py", op_id, "--reach", "1")
        gaps = number(r"^GAPS:.*\((\d+)\)", text, -1)
        covered = re.search(r"replies covered, first \d+ opponent moves: ([\d.]+%)", text)
        book = re.search(r"book end, club games alone: ([\d.]+%)", text)
        answered = re.search(r"leave, ([\d.]+%) of those on a move with the engine's answer", text)
        rows.append(broken("coverage", text) if gaps < 0 else
                    ("coverage", f"{gaps} GAPS; replies covered {covered.group(1) if covered else '?'}, book end "
                     f"{book.group(1) if book else '?'}, exits answered {answered.group(1) if answered else '?'}",
                     "FAIL" if gaps else "ok"))

        text, _ = script("learner-mistakes.py", op_id)
        found = number(r"^(\d+) common learner mistake", text, -1)
        missing = number(r"(\d+) with nothing in the course", text, -1)
        rows.append(broken("mistakes", text) if found < 0 or missing < 0 else
                    ("mistakes", f"{found} common learner mistakes, {missing} unanswered"
                     + "".join(f"; {ln.split('MISSING', 1)[1].strip()[:80]}" for ln in text.splitlines()
                               if "MISSING" in ln)[:300], "FAIL" if missing else "ok"))

        text, _ = script("shares.py", op_id)
        thin = number(r"^(\d+) share\(s\) quoted from under", text, -1)
        unchecked = number(r"(\d+) unchecked offline", text, 0)
        rows.append(broken("shares", text) if thin < 0 else
                    ("shares", f"{thin} club shares quoted from under 50 games"
                     + (f", {unchecked} unchecked offline" if unchecked else "")
                     + "".join(f"; {ln[3:].split(':')[0]}" for ln in text.splitlines() if ln.startswith("!!"))[:200],
                     "FAIL" if thin else "look" if unchecked else "ok"))

    text, code = script("generate.py", op_id, "--status", "--recorded")
    stale = [ln.split()[1].rstrip(":") for ln in text.splitlines() if "would run" in ln]
    evals = os.path.join(ROOT, "src", "content", "evals", f"{op_id}.json")
    if os.path.exists(evals):
        with open(evals, encoding="utf-8") as f:
            short = sum(1 for v in json.load(f)["scores"].values() if "d" in v)
        if short:
            rows.append(("depth", f"{short} shipped scores stopped short of depth 20 by the node cap", "look"))
    # `look`, not FAIL: the fingerprints live in this machine's .engine/generate/, so a step reads as
    # stale after an edit to its own script or on a box that never ran it, as well as after a content
    # edit. Run generate.py <id>; it reruns only what changed.
    rows.append(broken("generated", text) if code else
                ("generated", "every step up to date" if not stale else f"would rerun: {', '.join(stale)}",
                 "look" if stale else "ok"))

    path = os.path.join(ROOT, ".engine", "crosscheck", f"{op_id}.txt")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            text = f.read()
        confirmed = number(r"^CONFIRMED.*\((\d+)\)", text, 0)
        unchecked = number(r"^(\d+) positions were not checked", text, 0)
        rows.append(("crosscheck", f"{confirmed} CONFIRMED, {unchecked} positions unchecked",
                     "look" if confirmed or unchecked else "ok"))
    else:
        rows.append(("crosscheck", "no report: run generate.py", "FAIL"))

    if not trap:
        path = os.path.join(ROOT, ".engine", "trapscan", f"{op_id}.txt")
        if os.path.exists(path):
            with open(path, encoding="utf-8") as f:
                rows.append(traps_row(f.read()))
        else:
            rows.append(("traps", "no report: generate.py runs trap-scan last", "FAIL"))

    rows.append(("narration", "recording is off: an edit records nothing, and recorded clips keep playing", "n/a"))
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("opening")
    ap.add_argument("--markdown", action="store_true", help="a table to paste into the PR")
    ap.add_argument("--offline", action="store_true", help="never ask Lichess: rows that would need it say so")
    args = ap.parse_args()
    global OFFLINE
    OFFLINE = args.offline
    # A club file from before windows were recorded: every row reads the month its numbers came from.
    if not os.environ.get("CLUB_MONTHS") and implied_month(args.opening):
        MONTH["CLUB_MONTHS"] = implied_month(args.opening)
    trap = opening(args.opening).get("section") == "traps"
    rows = gates(args.opening, trap)
    if args.markdown:
        print(f"| Gate ({args.opening}) | Result | |\n| --- | --- | --- |")
        for gate, detail, status in rows:
            print(f"| {gate} | {detail.replace('|', '/')} | {status} |")
    else:
        for gate, detail, status in rows:
            print(f"  {status:<5} {gate:<11} {detail}")
    raise SystemExit(1 if any(status == "FAIL" for _, _, status in rows) else 0)


if __name__ == "__main__":
    main()
