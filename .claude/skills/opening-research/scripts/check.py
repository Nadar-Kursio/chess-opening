#!/usr/bin/env python3
"""Every gate a course has to pass that needs no engine, in one table for the PR.

    .venv/bin/python3 .claude/skills/opening-research/scripts/check.py carokann
    .venv/bin/python3 .claude/skills/opening-research/scripts/check.py carokann --markdown   # paste into the PR

Runs, from the worktree root, the scripts each new-course step asks for and reads their verdicts,
so nothing is left to remember at the end:

  build          src/build.py's warnings that name this course, and its moves without a note
  notes          verify-notes.py: note keys outside their line
  prose          verify-prose.py --check: claims the board, the evals or the record contradict
  overlap        overlap.py: unexplained conflicts with other courses
  coverage       coverage.py --reach 1: GAPS, replies covered, book end
  mistakes       learner-mistakes.py: common club mistakes on the learner's side, unanswered
  generated      generate.py --status: a generated file older than the content
  crosscheck     .engine/crosscheck/<id>.txt: CONFIRMED rows to read, positions left unchecked
  traps          .engine/trapscan/<id>.txt: NEW trap candidates, hanging pieces
  narration      in NARRATED or not; a narrated course is priced with new-course step 7

A row is `ok`, `look` (something to read and answer in the PR, not necessarily to change) or
`FAIL`. It exits 1 on any FAIL. A trap course skips the rows that need club data. Takes about a
minute, most of it the build; the club numbers come from the explorer cache.
"""
import argparse
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _course import opening                             # noqa: E402
from _engine import ROOT                                # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
PY = os.path.join(ROOT, ".venv", "bin", "python3")


def run(*argv):
    out = subprocess.run([PY, *argv], cwd=ROOT, capture_output=True, text=True)
    return out.stdout + out.stderr, out.returncode


def script(name, *argv):
    return run(os.path.join(HERE, name), *argv)


def number(pattern, text, default=None):
    found = re.search(pattern, text, re.M)
    return int(found.group(1).replace(",", "")) if found else default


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

    text, _ = script("verify-notes.py", op_id)
    stray = text.count("!! note")
    rows.append(("notes", f"{stray} note keys outside their line", "FAIL" if stray else "ok"))

    text, _ = script("verify-prose.py", op_id, "--check")
    failed = number(r"^(\d+) claim\(s\) failed", text, -1)
    allowed = number(r"(\d+) allowed by prose-allow", text, 0)
    rows.append(("prose", f"{failed} claims failed" + (f", {allowed} allowed by prose-allow.json" if allowed else ""),
                 "FAIL" if failed else "ok"))

    text, _ = script("overlap.py", op_id)
    unexplained = number(r"^(\d+) unexplained conflict", text, -1)
    rows.append(("overlap", f"{unexplained} unexplained conflicts", "FAIL" if unexplained else "ok"))

    if not trap:
        text, _ = script("coverage.py", op_id, "--reach", "1")
        gaps = number(r"^GAPS:.*\((\d+)\)", text, -1)
        covered = re.search(r"replies covered, first \d+ opponent moves: ([\d.]+%)", text)
        book = re.search(r"book end, club games alone: ([\d.]+%)", text)
        answered = re.search(r"leave, ([\d.]+%) of those on a move with the engine's answer", text)
        rows.append(("coverage", f"{gaps} GAPS; replies covered {covered.group(1) if covered else '?'}, book end "
                     f"{book.group(1) if book else '?'}, exits answered {answered.group(1) if answered else '?'}",
                     "FAIL" if gaps else "ok"))

        text, _ = script("learner-mistakes.py", op_id)
        found = number(r"^(\d+) common learner mistake", text, 0)
        missing = number(r"(\d+) with nothing in the course", text, 0)
        rows.append(("mistakes", f"{found} common learner mistakes, {missing} unanswered"
                     + "".join(f"; {ln.split('MISSING', 1)[1].strip()[:80]}" for ln in text.splitlines()
                               if "MISSING" in ln)[:300], "FAIL" if missing else "ok"))

    text, _ = script("generate.py", op_id, "--status")
    stale = [ln.split()[1].rstrip(":") for ln in text.splitlines() if "would run" in ln]
    # `look`, not FAIL: the fingerprints live in this machine's .engine/generate/, so a step reads as
    # stale after an edit to its own script or on a box that never ran it, as well as after a content
    # edit. Run generate.py <id>; it reruns only what changed.
    rows.append(("generated", "every step up to date" if not stale else f"would rerun: {', '.join(stale)}",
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
                text = f.read()
            new = len(re.findall(r"\[NEW", text))
            loose = len(re.findall(r"\[hanging", text))
            rows.append(("traps", f"{new} NEW trap candidates, {loose} hanging pieces", "look" if new else "ok"))
        else:
            rows.append(("traps", "no report: generate.py runs trap-scan last", "FAIL"))

    with open(os.path.join(ROOT, "trainer", "src", "lib", "speech.ts"), encoding="utf-8") as f:
        speech = f.read()
    narrated = re.search(rf"^\s+{re.escape(op_id)}: \[", speech.split("export const NARRATED", 1)[-1].split("};", 1)[0],
                         re.M)
    rows.append(("narration", "in NARRATED: a changed word records new clips on the next deploy" if narrated
                 else "not narrated (price it with new-course step 7, then revert)", "look" if narrated else "ok"))
    return rows


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("opening")
    ap.add_argument("--markdown", action="store_true", help="a table to paste into the PR")
    args = ap.parse_args()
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
