#!/usr/bin/env python3
"""Generate every committed data file a course needs, in order, as one resumable job.

    .venv/bin/python3 .claude/skills/opening-research/scripts/generate.py jobava --background
    .venv/bin/python3 .claude/skills/opening-research/scripts/generate.py jobava            # in the foreground
    .venv/bin/python3 .claude/skills/opening-research/scripts/generate.py jobava --status   # what would run, and why

A course's generated files depend on each other, and the order is the one the skill used to
list by hand: sidelines (they add positions) before the club counts of those positions, both
before the eval bar, the verdicts and the exits that read them, and the cloud cross-check last.
A trap course (section "traps") has no club data or sidelines: it needs the evals, the book
moves and the cross-check only.

The dossier goes first, without the lock, because the explorer is slow (roughly 20 to 30
requests a minute) and sidelines.py asks it about every position it judges: walked first,
those answers are cached, and the engine steps never hold the box's lock while waiting on
Lichess.

  step        writes                                  needs        lock                          expect
  dossier     .engine/dossier/<id>.course.txt         net          no                            30 min
  sidelines   src/content/sidelines/<id>.json         engine, net  its own, only while searching  60
  club        src/content/club/<id>.json              net          no                            20
  evals       src/content/evals/<id>.json             engine       its own, only while searching  60
  book        src/content/book/<id>.json              net          no                            10
  verdicts    src/content/verdicts/<id>.json          engine       yes                           60
  exits       src/content/exits/<id>.json             engine       its own, only while searching  150
  crosscheck  .engine/crosscheck/<id>.txt (a report)  engine, net  its own, for the engine part  30
  trapscan    .engine/trapscan/<id>.txt (a report)    engine, net  its own, only while searching  60

The dossier step writes <id>.course.txt, beside the research dossier <id>.txt from step 1 of
new-course, which it used to overwrite. The `expect` column is the first run of a new course,
measured on the Jobava and Caro-Kann courses (a rerun after an edit is a fraction of it); a step
still running past it says so in the log, once, so the PR can name the step that ran long.

Each step is skipped when nothing it reads has changed since it last succeeded: the course's
content (the OPENING data itself, so reformatting the module costs nothing), the generated files
before it in the chain, and its own script. .engine/generate/<id>.json keeps those fingerprints;
--force reruns every step anyway, --only runs the ones named. The state also keeps the arguments
each step last ran with: `--status --recorded` fingerprints every step with those rather than the
ones given, so a course generated at --threads 1 reads up to date there (check.py asks it that way)
while a content, script or input change still reads stale. Engine steps take the box-wide
lock (.worktrees/.heavy.lock) one at a time, at nice 10, so a second course generating at the same
time waits instead of halving both.

--background detaches, prints the pid and the log path (.engine/generate/<id>.log), and returns.
Wait for the log's last line to start "done" or "failed"; `kill -- -<pid>` stops the whole job.

One node cap holds for every engine step (--nodes, 60 million by default, about 40 s a search on
this box): a search that passes it is taken at the depth it reached and cached as such, so a
lopsided raid line does not cost a minute or more a position. --nodes 5000000 is the setting for a
course full of them (the Vienna's 4.Qg4 trees); a cached answer is used whatever cap made it. The cap
goes to every step as SEARCH_NODES, not as an argument, so it is not part of a step's fingerprint: a
course generated at 5 million does not read as stale to `--status` (or check.py) at the default.

Sidelines are held to the course's size (--reach, --share, --moves): a reply grows into a
sideline when it is chosen by --share % of club games at a position --reach % of the course's
games get to, in the opponent's first --moves moves. The defaults keep a course the size a coach
would teach; widen them on purpose, never to chase a coverage number.
"""
import argparse
import fcntl
import hashlib
import json
import os
import re
import subprocess
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _engine import ROOT                                # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
SHARED_LOCK = os.path.join(os.path.dirname(ROOT) if os.path.basename(os.path.dirname(ROOT)) == ".worktrees"
                           else os.path.join(ROOT, ".worktrees"), ".heavy.lock")
# HEAVY_LOCK picks the engine slot, for a course given its own while the shared one is crowded.
LOCK = os.environ.get("HEAVY_LOCK") or SHARED_LOCK
STATE = os.path.join(ROOT, ".engine", "generate")
INCOMPLETE = 3      # crosscheck.py's "report written, some positions unchecked"
EXPECTED = {"dossier": 30, "sidelines": 60, "club": 20, "evals": 60, "book": 10, "verdicts": 60, "exits": 150,
            "crosscheck": 30, "trapscan": 60}


def steps(op_id, args, trap):
    """(name, script, arguments, files it writes, generated files it reads, takes the lock)."""
    py = os.path.join(ROOT, ".venv", "bin", "python3")
    own = lambda folder: os.path.join("src", "content", folder, f"{op_id}.json")   # noqa: E731
    threads = str(args.threads)
    chain = [
        ("dossier", "dossier.py", [op_id, "--name", f"{op_id}.course"],
         [os.path.join(".engine", "dossier", f"{op_id}.course.txt")], [], False),
        ("sidelines", "sidelines.py", [op_id, "--threads", threads, "--reach", str(args.reach),
                                       "--share", str(args.share), "--moves", str(args.moves), "--lock", LOCK],
         [own("sidelines")], [], False),
        ("club", "club-moves.py", [op_id], [own("club")], [own("sidelines")], False),
        ("evals", "position-evals.py", [op_id, "--threads", threads, "--lock", LOCK]
         + (["--skip", args.skip] if args.skip else []), [own("evals")], [own("sidelines")], False),
        ("book", "book.py", [op_id], [own("book")], [own("evals")], False),
        ("verdicts", "move-verdicts.py", [op_id, "--workers", threads], [own("verdicts")], [own("sidelines")], True),
        ("exits", "exits.py", [op_id, "--games", str(args.exit_games), "--threads", threads, "--lock", LOCK],
         [own("exits")], [own("sidelines"), own("club")], False),
        ("crosscheck", "crosscheck.py", [op_id, "--threads", threads, "--lock", LOCK],
         [os.path.join(".engine", "crosscheck", f"{op_id}.txt")], [own("evals"), own("sidelines")], False),
        ("trapscan", "trap-scan.py", [op_id, "--threads", threads, "--lock", LOCK],
         [os.path.join(".engine", "trapscan", f"{op_id}.txt")], [own("sidelines"), own("club")] + trap_modules(),
         False),
    ]
    if trap:
        chain = [s for s in chain if s[0] in ("evals", "book", "crosscheck")]
    return [(name, [py, os.path.join(HERE, script)] + argv, writes, reads, os.path.join(HERE, script), lock)
            for name, script, argv, writes, reads, lock in chain]


def trap_modules():
    """The trap courses' modules: trap-scan.py marks a candidate NEW or `trap course X` by them."""
    folder = os.path.join("src", "content", "openings")
    out = []
    for name in sorted(os.listdir(os.path.join(ROOT, folder))):
        if name.endswith(".py"):
            with open(os.path.join(ROOT, folder, name), encoding="utf-8") as f:
                if '"section": "traps"' in f.read():
                    out.append(os.path.join(folder, name))
    return out


def digest(*parts):
    h = hashlib.sha256()
    for part in parts:
        h.update(part if isinstance(part, bytes) else str(part).encode())
    return h.hexdigest()[:16]


def file_digest(rel):
    path = os.path.join(ROOT, rel)
    if not os.path.exists(path):
        return "missing"
    with open(path, "rb") as f:
        return digest(f.read())


def content_digest(op_id):
    """The course's data, not its source: what every step actually reads."""
    out = subprocess.run([os.path.join(ROOT, ".venv", "bin", "python3"), "-c",
                          "import json, sys; sys.path.insert(0, 'src'); from importlib import import_module; "
                          f"print(json.dumps(import_module('content.openings.{op_id}').OPENING, sort_keys=True))"],
                         cwd=ROOT, capture_output=True, text=True)
    if out.returncode:
        raise SystemExit(f"content.openings.{op_id} does not import:\n{out.stderr}")
    return digest(out.stdout), json.loads(out.stdout)


def fingerprint(content, step, argv=None):
    """`argv`, a step's arguments as arguments_of gives them, in place of the ones it has now."""
    _, _, _, reads, script, _ = step
    with open(script, "rb") as f:
        code = f.read()
    argv = arguments_of(step) if argv is None else argv
    return digest(content, " ".join(argv), digest(code), *[file_digest(r) for r in reads])


def arguments_of(step):
    # The slot a step ran in does not change what it writes, so fingerprints name the shared one.
    return [SHARED_LOCK if a == LOCK else a for a in step[1][2:]]


def with_threads(argv, threads):
    return [str(threads) if i and argv[i - 1] in ("--threads", "--workers") else a for i, a in enumerate(argv)]


def ran_as_recorded(content, step, state):
    """Whether a step's inputs are unchanged since it last succeeded, whatever arguments it ran with.

    A state from before arguments were recorded holds only the fingerprint: then any thread count
    up to 4 that reproduces it will do, since a hash that matches proves the same content, script
    and inputs."""
    name = step[0]
    ran = state.get("args", {}).get(name)
    if ran is not None:
        return fingerprint(content, step, ran) == state.get(name)
    return any(fingerprint(content, step, with_threads(arguments_of(step), n)) == state.get(name)
               for n in range(1, 5))


def load_state(op_id):
    path = os.path.join(STATE, f"{op_id}.json")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    return {}


def save_state(op_id, state):
    os.makedirs(STATE, exist_ok=True)
    path = os.path.join(STATE, f"{op_id}.json")
    tmp = f"{path}.{os.getpid()}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=1)
    os.replace(tmp, path)


def cut_short(rel):
    """Whether a report is one trap-scan.py left PARTIAL when it was stopped: no step's real output."""
    if not rel.endswith(".txt"):
        return False
    with open(os.path.join(ROOT, rel), encoding="utf-8") as f:
        return re.search(r"^PARTIAL:", f.read(), re.M) is not None


def unchecked_count(op_id):
    """How many positions crosscheck.py's last report says it could not check."""
    path = os.path.join(ROOT, ".engine", "crosscheck", f"{op_id}.txt")
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f:
            found = re.search(r"^(\d+) positions were not checked", f.read(), re.M)
        if found:
            return int(found.group(1))
    return "some"


def log(text):
    print(f"{time.strftime('%H:%M:%S')} {text}", flush=True)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("opening")
    ap.add_argument("--threads", type=int, default=2)
    ap.add_argument("--reach", type=float, default=1.0, help="sidelines: grow at positions this share (%%) of games reach")
    ap.add_argument("--share", type=float, default=5, help="sidelines: ...from replies chosen this often (%%)")
    ap.add_argument("--moves", type=int, default=6, help="sidelines: ...in the opponent's first N moves")
    ap.add_argument("--exit-games", type=int, default=10, help="exits: answer club moves with this many games (a whole "
                    "month of the explorer is about four times the old stream sample, so 10 is the old 3)")
    ap.add_argument("--skip", default="", help="position-evals: model games to leave unscored, comma-separated "
                    "(default: the ones the course's evals file already skips)")
    ap.add_argument("--nodes", type=int, default=int(os.environ.get("SEARCH_NODES", "60000000")),
                    help="the node cap of every engine step, passed to each as SEARCH_NODES and so kept out of the "
                    "steps' fingerprints (default SEARCH_NODES, else 60 million; 0: no cap)")
    ap.add_argument("--only", help="run only these steps, comma-separated")
    ap.add_argument("--force", action="store_true", help="rerun steps even when nothing they read changed")
    ap.add_argument("--status", action="store_true", help="say what would run, and stop")
    ap.add_argument("--recorded", action="store_true", help="with --status: judge each step by the arguments it "
                    "last ran with, not these (what check.py asks: is anything generated older than its inputs)")
    ap.add_argument("--background", action="store_true", help="detach, print the pid and log path, return")
    args = ap.parse_args()

    if args.background:
        os.makedirs(STATE, exist_ok=True)
        logpath = os.path.join(STATE, f"{args.opening}.log")
        argv = [a for a in sys.argv if a != "--background"]
        with open(logpath, "w") as out:
            child = subprocess.Popen([sys.executable] + argv, cwd=ROOT, stdout=out, stderr=subprocess.STDOUT,
                                     stdin=subprocess.DEVNULL, start_new_session=True)
        print(f"generating {args.opening}: pid {child.pid}, log {os.path.relpath(logpath, ROOT)}\n"
              f"wait for a last line starting 'done' or 'failed'; stop it with kill -- -{child.pid}")
        return

    content, op = content_digest(args.opening)
    trap = op.get("section") == "traps"
    if not args.skip:
        evals = os.path.join(ROOT, "src", "content", "evals", f"{args.opening}.json")
        if os.path.exists(evals):
            with open(evals, encoding="utf-8") as f:
                args.skip = ",".join(json.load(f).get("skipped") or [])
    chain = steps(args.opening, args, trap)
    only = set(args.only.split(",")) if args.only else None
    state = load_state(args.opening)
    started = time.time()
    incomplete = ""
    log(f"{args.opening}: {'trap course, evals, book and cross-check only' if trap else 'repertoire course'}, "
        f"{len(chain)} steps")
    for step in chain:
        name, argv, writes, _, _, locked = step
        mark = fingerprint(content, step)
        partial = any(os.path.exists(os.path.join(ROOT, w)) and cut_short(w) for w in writes)
        exists = all(os.path.exists(os.path.join(ROOT, w)) for w in writes) and not partial
        fresh = exists and state.get(name) == mark
        if args.status and args.recorded:
            fresh = exists and ran_as_recorded(content, step, state)
        elif fresh and not args.status:
            state.setdefault("args", {})[name] = arguments_of(step)
        if (only and name not in only) or (fresh and not args.force and not only):
            log(f"{name}: {'not asked for' if only and name not in only else 'up to date'}")
            continue
        if args.status:
            why = "never run" if name not in state else "its report was cut short" if partial else "its inputs changed"
            log(f"{name}: would run ({why})")
            continue
        waited = 0.0
        with open(LOCK, "a") as lock:
            if locked:
                log(f"{name}: waiting for the engine lock")
                queued = time.time()
                fcntl.flock(lock, fcntl.LOCK_EX)
                waited = time.time() - queued
            log(f"{name}: running" + (f" after {waited / 60:.1f} min in the queue" if locked else ""))
            began = time.time()
            child = subprocess.Popen(["nice", "-n", "10" if locked else "5"] + argv, cwd=ROOT,
                                     env={**os.environ, "SEARCH_NODES": str(args.nodes)})
            try:
                returncode = child.wait(timeout=EXPECTED[name] * 60)
            except subprocess.TimeoutExpired:
                log(f"{name}: still running after {EXPECTED[name]} min, longer than a new course's first run; "
                    f"say so in the PR")
                returncode = child.wait()
        if name == "crosscheck" and returncode == INCOMPLETE:
            unchecked = unchecked_count(args.opening)
            log(f"{name}: incomplete, {unchecked} positions unchecked while the cloud kept asking for a pause; "
                f"the next run checks the rest")
            incomplete = f" (crosscheck incomplete: {unchecked} unchecked)"
            continue
        if returncode:
            log(f"failed: {name} exited {returncode} after {int(time.time() - began)} s")
            sys.exit(returncode)
        # Fingerprinted after the run: a step's own output may be an input of a later one.
        state[name] = fingerprint(content, step)
        state.setdefault("args", {})[name] = arguments_of(step)
        save_state(args.opening, state)
        log(f"{name}: done in {(time.time() - began) / 60:.1f} min of work")
    if not args.status:
        save_state(args.opening, state)
        log(f"done: {args.opening} in {(time.time() - started) / 60:.1f} min{incomplete}")


if __name__ == "__main__":
    main()
