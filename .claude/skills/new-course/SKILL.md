---
name: new-course
description: Ship a new ChessLab course end to end, the way a coach would teach it — map the opening from the Lichess explorer, choose chapters from what club players really play, author notes, plans, deviations, traps and model games, generate the eval bar, verdicts, sidelines and sparring data in one resumable job, verify every claim against the engine, price the narration. Use when asked to add, build or create a course ("add the <X> course", "make a Caro-Kann course"), or to rebuild an existing one from scratch. For checking or deepening commentary in a course that already exists, use opening-research.
---

# Shipping a new ChessLab course

A course is what a good coach would teach a 1200-2000 player in a few sessions: the
ideas first, then the six to ten roads the opponent really takes, what to do on each,
the traps on both sides, one or two real games, and a plan for when the opponent leaves
the book. It is not every reply to every move. The size budget below is the default;
widening it is a decision for the user, never a way to chase a coverage number.

Every chess fact comes from data, never from memory: what club players choose from the
Lichess explorer, what masters chose and how it went from the masters explorer, every
number on the page from `.engine/stockfish` at depth 20. The opening-research skill
(`.claude/skills/opening-research/SKILL.md`) holds the detail behind each step, and this
checklist links to its sections rather than repeating them.

**Where the time goes**: research is network time with no engine (the dossier, about 20
to 30 minutes the first time); the engine runs once, as one background job, while you
check the app, and only the steps an edit touched run again. Measured on the Jobava (#65)
and the Caro-Kann (#70), first run / rerun after an edit, in minutes:

| dossier | sidelines | evals | verdicts | exits | whole job |
| --- | --- | --- | --- | --- | --- |
| 15 | 12, 55 / 14 | 55, 33 / 6 | 16, 51 / 15 | 101, 144 / 19 | 306 / 111 (#70) |

The generate log times each step and says when one runs past its expected time; put
those minutes in the PR, so the next course's estimate is a measurement.

## The size budget

| | Default | Why |
| --- | --- | --- |
| Chapters | 6 to 10, 12-24 plies each | one per road reached in about 5%+ of the course's club games, or one that needs its own plan |
| Deviations | 60 to 90 | named theory, mistakes worth punishing, what a quiz should ask; the Jobava and the Caro-Kann shipped 86 each. This is the one budget: opening-research's Scope points here |
| Sidelines | generated, at positions 1%+ of games reach | `generate.py --reach 1`; the rest is the "leaving the book" card |
| Coverage | `coverage.py <id> --reach 1` lists no GAPS | about 85% of club replies in the first 6 moves; 92% cost the Jobava course 280 sidelines |
| Model games | one per main pawn structure the chapters reach | real PGN, annotated where a guess teaches something; the Caro-Kann's Advance chapters (10.3% and 5.5% of games) shipped with none |

## 0. Set up

Commands run from the worktree root. An agent's shell forgets its directory between
commands, so start each with `cd /home/ec2-user/chess-opening/.worktrees/<id> &&`
(`build.py` writes relative to the current directory: from anywhere else it rebuilds
`main`). `<id>` is the module name.

```bash
git -C /home/ec2-user/chess-opening fetch origin
git -C /home/ec2-user/chess-opening worktree add /home/ec2-user/chess-opening/.worktrees/<id> -b feat/<id>-course origin/main
cd /home/ec2-user/chess-opening/.worktrees/<id> && ln -s ../../.venv .venv && ln -s ../../.engine .engine
cd /home/ec2-user/chess-opening/.worktrees/<id> && (ls .engine/stockfish || .claude/skills/opening-research/scripts/setup-engine.sh)
ls ~/.config/lichess-token    # the club explorer needs it: ask the user for a Lichess API token (no scopes) if missing
```

Heavy work shares one box (4 cores), and **the lock table in `CLAUDE.md` (Locks) says
which lock each command takes**: `.heavy.lock` for Stockfish only, `.build.lock` for the
Node builds and Playwright, none for `build.py --emit`, the tests and `tsc`. With the two
apart, step 6's `next build` runs while `generate.py` holds the engine. `generate.py`
takes the engine lock itself, a step at a time. Lichess requests are queued box-wide by
`_lichess.py`, so two agents researching at once just take turns.

## 1. Map the opening: the dossier

```bash
cd /home/ec2-user/chess-opening/.worktrees/<id> && .venv/bin/python3 .claude/skills/opening-research/scripts/dossier.py <id> --start d4 --system Nc3 Bf4
# a Black course names White's first move and Black's signature moves:
#   dossier.py caro --side black --start e4 --system c6
```

`--start` is played as given; `--system` is the course's signature moves, played in the
learner's first `--by` (4) moves unless the cloud rates one 50cp or more below its best
there (marks.py's inaccuracy band; it then says so under CHOICES and plays the masters'
move instead). When the signature move only suits some of the opponent's replies, run
`scan.py` on the candidates at the move it is first played, then limit `--by` to that
move (the Vienna: `--system Nc3 f4 --by 3`). No engine, no lock: about 20 to 30 minutes the first time (the
Jobava London walked 505 positions on about 1,000 requests; the Vienna 537 in 13 minutes),
limited by the explorer's rate (roughly 20 to 30 requests a minute; the client paces
itself, and a `429 ... waiting 60 s` line is that pacing, not a failure), about a second
after. The queue is shared by every agent on the box and backs off to one request every
4 seconds after a run of 429s, which has stretched a walk threefold: run your `scan.py`
candidates (engine, its own lock) while it walks.
Everything is cached under `.engine/lichess/` for every worktree. It writes
`.engine/dossier/<id>.txt` (step 5's job writes its own `<id>.course.txt` beside it and
never overwrites this one); read all of it:

- **THE MAP**: every opponent position reached in 1%+ of the course's games, its club
  replies (share, and the learner's score from the club games), and the move the walk
  played for the learner, with why (`system`, `masters`, `cloud`).
- **CHAPTERS**: positions reached in 5%+ of games, each with the `record` to paste (the
  masters explorer, 2200+ over-the-board games; none under 50 games) and the best-known
  master games there.
- **TRAPS**: club replies the cloud rates 1.5 pawns+ in the learner's favour (to set) and
  moves club players on the learner's side choose 10%+ that cost that much (to dodge).
- **CHOICES TO CHECK**: learner moves the walk was unsure of.

The cloud's numbers in the dossier are for choosing. Nothing it says ships: every number
on the page is measured again at depth 20 in step 5.

## 2. Choose the chapters, write the main line

1. **The course's own moves come from masters and the engine**, never from club games:
   the dossier's `masters` moves, `explorer.py` for any position you want to look at
   (`explorer.py --club "d4 d5 Nc3 Nf6 Bf4 e6"`) and for a whole line, a row per ply
   with the club's and the masters' share of each move and the shipped eval
   (`explorer.py --line "d4 d5 Nc3 Nf6 Bf4 e6 Nb5" --course <id>`, or `--follow 10` to
   extend a position by the masters' main line), and `scan.py` to check a candidate
   ([1. Research](../opening-research/SKILL.md#1-research)). Scan the learner's chapter
   moves only, and at `DEPTH=16` while choosing (about four times faster, and the engine
   queue is shared): step 4's `verify-branches.py` measures every deviation at depth 20
   and its `best` column names the answer, so pre-scanning the deviations duplicates it. Club games decide which
   replies need an answer. Names come from Wikipedia and Wikibooks
   ([references/sources.md](../opening-research/references/sources.md)).
2. Choose 6 to 10 chapters from CHAPTERS and THE MAP, ordered by how often a game gets
   there. Then write the module with its main line (`id`, `name`, `orientation`,
   `section`, `deep`, `progression`, one line with `name`, `slug` and `moves`; the
   required keys are in `tests/test_content.py`), add the id to `ORDER` in
   `src/content/openings/__init__.py`, and add the other chapters' moves. **Then run
   `dossier.py <id>` again, before writing a note**: it now walks the course's own moves
   (from every move the chapters share), and every club share the notes quote comes from
   that second map, not the first, whose `--system` walk may have followed replies to a
   move the course does not play.
3. `club-moves.py <id>` (network only, no engine) writes the club file `coverage.py`
   needs, then `coverage.py <id> --reach 1`: every row under GAPS gets an answer, a chapter, an
   authored deviation, or nothing authored (step 5's sidelines answer the rest). With one
   chapter coverage reads 100%; it only means something once chapters part.
4. `overlap.py <id>` (seconds): link both ways with every course that shares positions,
   a branch entry with `see: "<other>#<slug>"` here and the same in the other module (trap
   courses are linked by the build). A course from the other chair (`(other chair)`: a
   White system and a Black defence that transpose) gets the same `see` links when the
   shared position is past the first few moves; the build adds none. When the other course
   never names the shared position (a transposition it does not teach), its back-link goes
   at the last position both courses reach before they part, as a branch entry for this
   course's move there (the Vienna's link from the Four Knights sits at 1.e4 e5, on 2.Nc3). Each `CONFLICT` is a
   position where two courses tell the learner, from the same chair, to play different
   moves. Conflicts where the openings part in the first two moves are only counted
   (`--all` lists them); `[explained]` and `[both fine]` need nothing. `[unexplained]`
   does, in the course whose move is weaker or less usual: play the same move there (after
   checking that move with `scan.py`: the Vienna copied the Four Knights' 6.d3 to clear a
   conflict, and `verify-branches.py` then showed it handed the edge back), or add a
   branch entry for the
   other course's move whose `why` says why this course plays its own. A conflict inside a
   generated sideline is fixed in the other course, never in the sideline file.
5. Traps: start from the dossier's candidates and the opening's Wikipedia/Wikibooks
   traps. `trap-scan.py` needs the deviations, and its searches share the sideline cache, so it
   runs as the last step of step 5's job, scoring only the club moves that could clear
   the trap-course bar (met in 0.05%+ of the course's games, or by 300+ club games: 7,029
   moves to score on the Caro-Kann became 2,891). Its report is
   `.engine/trapscan/<id>.txt`: a `NEW` trap is a trap course to write ([Trap
   courses](../opening-research/SKILL.md#trap-courses)); a `hanging` one (the punishment
   takes a piece nothing defends) is a deviation, not a trap course.

## 3. Author it like a coach

Per [2. Author](../opening-research/SKILL.md#2-author) and [Writing for the
trainer](../opening-research/SKILL.md#writing-for-the-trainer). Done means:

- **the ideas first**: `theory` says what the opening is for, its pawn structures and each
  side's plans, in words a club player can use at the board;
- a `note` on **every learner move** in every chapter (`N moves, 0 without commentary`
  from the build), written for this opening;
- **the why of the move order**: wherever the course's move is 30cp+ below the engine's
  best or is not the masters' most played move (`explorer.py --line` shows both), its note
  says what the course gets for it. A learner move that still carries a `?!` or `??` mark
  is a build warning until its note names the engine's view and the reason ("the engine
  prefers 3.e4 by half a pawn; the course plays 3.Bf4 because..."), or the chapter plays
  another move;
- **the learner's common mistakes**: every row `learner-mistakes.py <id>` prints (a move
  15%+ of club players on the learner's side choose that costs 60cp+) is answered by a
  "Not X, because..." sentence in that move's note, with the reason from the engine, or a
  learner-side branch entry whose `why` gives it. It prints `MISSING` for the rest;
- a `plan` card for every chapter, `next` saying what to do on the next move, and one
  item saying what the opponent aims for once the line ends ("if they play X, then...");
- deviations at the real decision points, severity from `verify-branches.py`, an answer
  in `line`; every `blunder` with its refutation in `line`. **Where club players' main
  reply to a deviation is itself a mistake, the `line` follows that reply**, so the
  learner practises the punishment (the club move, not the engine's best);
- **no line ends on the opponent's move**: the learner's next move is taught or the line
  is cut a move earlier;
- one model game per main pawn structure the chapters reach: pick from the dossier's
  master games and print them with `dossier.py --pgn <game id>` (or `fetch-games.py` for a
  player's archive); never type a game in;
- `record` only from the dossier or `explorer.py`, none for an engine-only line; a `slug`
  on every line; `drill: True`;
- the id in `ORDER`, in `PORTED` in `src/build.py`, and for a repertoire course in
  `FEATURED` in `trainer/src/lib/catalog.ts`; its `section` exists in
  `src/content/sections.py`.

Everything the learner reads follows `tests/prose.json`: no em dashes, no chatbot
phrasing. Run `verify-prose.py <id> --check` and `verify-notes.py <id>` as you write.

## 4. Verify the claims before generating

```bash
cd /home/ec2-user/chess-opening/.worktrees/<id> && THREADS=2 flock /home/ec2-user/chess-opening/.worktrees/.heavy.lock nice -n 10 .venv/bin/python3 .claude/skills/opening-research/scripts/verify-branches.py <id>
cd /home/ec2-user/chess-opening/.worktrees/<id> && .venv/bin/python3 .claude/skills/opening-research/scripts/verify-notes.py <id>
cd /home/ec2-user/chess-opening/.worktrees/<id> && .venv/bin/python3 .claude/skills/opening-research/scripts/verify-prose.py <id> --check
cd /home/ec2-user/chess-opening/.worktrees/<id> && .venv/bin/python3 .claude/skills/opening-research/scripts/verify-prose.py <id> --counts
```

[3. Verify](../opening-research/SKILL.md#3-verify) explains each flag. `--check` must
print `0 claim(s) failed`: fix the sentence, or, for an intended exception, add it to
`scripts/prose-allow.json` with the reason. `--counts` puts the board's numbers (and the
line's record, beside any sentence about games or results) next to the claims `--check`
cannot settle; read them. Fix the text, then re-run. Generating before the lines settle
only means generating twice.

## 5. Generate everything, once, in the background

```bash
cd /home/ec2-user/chess-opening/.worktrees/<id> && .venv/bin/python3 .claude/skills/opening-research/scripts/generate.py <id> --background
```

It prints a pid and a log, `.engine/generate/<id>.log`, and runs: the dossier on the
course's own moves first, without the engine lock, so every explorer answer the later
steps need is cached before any of them holds the box's engine; then sidelines (the
course's exits from the chapters, grown at positions 1%+ of games reach), the committed
club counts the sparring partner plays from, the eval bar at depth 20 (a search past 60
million nodes is taken at the depth reached and marked so), the book moves (main-line
masters' moves that get no `?!` mark; none in a trap course), the wrong-move verdicts, the engine's answer to every club move that leaves the
course (most-reached first, written as it goes), the cloud cross-check and the trap scan.
Engine steps wait for the engine lock, and sidelines, the evals, the exits and the trap
scan take it only for a search the cache cannot answer, never while they wait on Lichess:
a rerun that finds everything cached never queues at all. Wait in a background command:

```bash
until tail -1 /home/ec2-user/chess-opening/.worktrees/<id>/.engine/generate/<id>.log | grep -qE '^[0-9:]+ (done|failed)'; do sleep 30; done
```

and use the time for step 6's build and step 7's app check of everything that doesn't
need the data: with the Node builds on their own lock, nothing waits for the engine. After
any content fix, run it again: only the steps whose inputs changed rerun
(`generate.py <id> --status` says which). `kill -- -<pid>` stops it; a stopped job
resumes from the caches.

Then read `.engine/crosscheck/<id>.txt`. A **CONFIRMED** row is a move where Lichess's
cloud (depth 30+) and a depth-28 search here both put it in a different band from the
shipped depth-20 numbers, and the deeper cost moved 20cp or more: whatever the course says
about that move (a severity, a mark, a sentence) needs a look. Fix the content, or say in
the PR why it stands. `EDGE` rows are band-edge flips under 20cp: nothing to do. The
shipped numbers stay at one target depth either way. When the log ends `done (crosscheck
incomplete: N unchecked)`, the cloud's pauses added up past the 20-minute budget:
run `generate.py <id>` again later, and if N is still not 0, the PR says N.

Then `.engine/trapscan/<id>.txt` (step 2's traps), `coverage.py <id> --reach 1`: GAPS (0),
and the build warns about nothing in this course.

## 6. Build and test

```bash
L=/home/ec2-user/chess-opening/.worktrees/.build.lock
cd /home/ec2-user/chess-opening/.worktrees/<id> && .venv/bin/python3 -m unittest discover tests
cd /home/ec2-user/chess-opening/.worktrees/<id> && .venv/bin/python3 src/build.py --emit   # read every warning
cd /home/ec2-user/chess-opening/.worktrees/<id>/trainer && flock $L npm ci && flock $L npm run content && npm test && flock $L npx next build && npx tsc --noEmit -p .
cd /home/ec2-user/chess-opening/.worktrees/<id> && ln -s ../../../web/node_modules web/node_modules && node tests/prose-ui.mjs && (cd web && flock $L npm run build && npm test); rm web/node_modules
```

No engine in any of it, so none of it takes `.heavy.lock` (the lock table in `CLAUDE.md`).

[4. Rebuild](../opening-research/SKILL.md#4-rebuild-and-check-the-site) explains each
build error.

## 7. Narration, then the app

**Narration costs money on the next deploy, not when you record.** `deploy.sh` runs
`narrate.ts` on every deploy, and it records every missing clip for every course in
`NARRATED`. So: add `<id>: ['brian']` to `NARRATED` in `trainer/src/lib/speech.ts`
locally, price it (`cd trainer && npm run content && npm run narrate -- --dry-run --course
<id>`), put the price in the PR, then **revert the entry**. Commit a `NARRATED` entry only
after the user approves recording (#65 and #70 had to take theirs out by hand). The budget
is **$5 per course** (`NARRATION_BUDGET_USD`, read per course by `narrate.ts`), except that
london, scandinavian, sicilian and queensgambit share one $5 pot from before budgets were
per course; `OVER` means cut words, never raise the budget without the user. Never record
words that may still change: every reworded sentence is paid for again.

**The app**, on a QA server, from `trainer/` after step 6's build (`trainer/README.md`):
`npm run env:dev`, then `sed -E 's#localhost:3021#localhost:<port>#g' .env.development.local >
.env.production.local`, **check the database host in it is `localhost:5520`, never
production**, `npm run db:migrate`, then `npx next start -p <port>` in the background. Then
the walker, under the build lock:

```bash
cd /home/ec2-user/chess-opening/.worktrees/<id>/trainer && flock /home/ec2-user/chess-opening/.worktrees/.build.lock node scripts/qa-course.mjs <id> --port <port> --out /home/ec2-user/chess-opening/.worktrees/_scratch/<id>/qa
```

It signs up a fresh local user and plays every chapter's Learn, Drill and Test and the
Quiz from the emitted JSON, then the course page and `/repertoire/<id>`, at 390x664,
320x568 and 1280x800 in light and dark, and fails on a console error, a page that scrolls
sideways or a move the board would not take. Look at its screenshots yourself. What it
does not drive, do by hand: Punish the blunder, a sideline from "When they leave the
line", three or four sparring games (a book end, an "End of your prep", running out of
lives), the Traps card and each linked trap course, and Settings naming the voice.

## 8. Report

```bash
cd /home/ec2-user/chess-opening/.worktrees/<id> && .venv/bin/python3 .claude/skills/opening-research/scripts/check.py <id> --markdown
```

prints every gate that needs no engine as one table for the PR, and exits 1 on any
`FAIL`: the build's warnings for this course, note keys, `verify-prose --check`,
unexplained overlaps, coverage (GAPS, replies covered, book end, exits answered),
unanswered learner mistakes, stale generated files, the cross-check's confirmed and
unchecked rows, NEW trap candidates and whether the course is narrated. It asks Lichess
about any position not cached yet, on the box-wide queue, so it can wait while another
course generates; `--offline` never asks and says which rows it skipped. A crashed check is
a `FAIL`. **On a narrated course a `FAIL` is the user's decision, not a fix to make**: a
reworded sentence records new paid clips on the next deploy. Paste it; add the
narration price, what was done with each `look` row, the engine-only chapters, how many
games that leave end on an answered move (aim for 90%+), and the generate log's minutes
per step.

## Upgrading an existing course

The same steps without the authoring from scratch: `dossier.py <id>` (the course's own
moves are walked, so THE MAP shows where club players leave it), `coverage.py`,
`overlap.py` and `learner-mistakes.py`, the content changes, then `generate.py <id>`,
which reruns only what the edits touched, the trap scan last. When the course's numbers
came from another source (records from pgnmentor's archive before November 2026), grep its
prose for the old source's numbers and words (`archive`, `games`, `scored`) and check each
against the line's record: `verify-prose.py <id> --counts` prints the record beside every
such sentence, and `--check` fails "Black has scored better" over a record with White
ahead. The Jobava kept "the archive's 165 games" over a record of 1,446. A course keeps the month of club games its committed
`src/content/club/<id>.json` names; `CLUB_MONTHS=2026-11 generate.py <id> --force` moves
it to a newer one, which changes every generated file. If the course is narrated, run the
dry-run against a scratch copy of the production clip names and ledger, never the production
folder: a changed word in a recorded line is a new clip, charged to that course.

```bash
N=/home/ec2-user/chess-opening/.worktrees/_scratch/<id>/narration; P=/home/ec2-user/chess-opening/trainer/narration
for v in brian amy matthew; do mkdir -p $N/$v && (cd $P/$v && ls) | (cd $N/$v && xargs -r touch); done; cp $P/ledger.json $N/
cd /home/ec2-user/chess-opening/.worktrees/<id>/trainer && NARRATION_DIR=$N npm run narrate -- --dry-run --course <id>
```
