# ChessLab trainer — chesslab.dev

The account-backed course app: every opening the build ships becomes a course of chapters (one per
line), grouped into units by the course's progression stages. Each chapter is a lesson, **Learn then Drill**,
and each unit ends in a checkpoint: every chapter's line from memory (**Test**) and its **Quiz**, mixed. Beside the path: free practice
against any line the course covers, drill shuffle and "punish the blunder" for the opponent's
authored mistakes. A Traps hub collects the trap openings. **Recall** keeps it all remembered:
spaced repetition across every course the learner has studied.

It reads the same JSON `src/build.py --emit` writes for `web/`, so adding an opening is still
data-only. Nothing about chess is computed here: legality is the packed `legal` strings (lines and,
since the trainer, branch positions too), scores are the shipped evals.

## Pieces

| | |
| --- | --- |
| Course model | `src/lib/course.ts` — chapters, steps, quiz questions, the free-practice tree. Pure; `npm test` runs it against the real compiled course. |
| Progress | `src/lib/progress.ts` + `db/migrations/`. Step completion is decided server-side from the counts a session reports (`stepPassed`). |
| Saving | `src/lib/outbox.ts` writes every result to the browser first, posts it to `/api/saves` (three tries) and keeps what fails until `OutboxSync` gets it through. The server ignores a repeat of the same id. |
| Course path | `src/lib/units.ts` (pure, `tests/units.test.ts` runs it over every course): a unit per `progression.stages` entry, a chapter in the stage of its tier or the nearest earlier one, stages without chapters closing the path as "keep going". `walkPath` gives each unit's state and the one next thing, which `courseProgress().next` hands to every gold button (`href`, `label`, `kind`): the first lesson not done, breadth first, or an open checkpoint. A checkpoint whose unit's last lesson was today (`learnerDays`) is best tomorrow (`isTomorrow`), so the path moves on to the next lesson, and it is never today's next thing (`forToday`). A clean Test counts the chapter's lesson as done, stamped with the Test's own time so it isn't a lesson taken today, and fills its Recall cards: that is how a checkpoint taken first tests out. Chapters are numbered in path order (`Chapter.number`, `chapterNumber`) everywhere the app names them. |
| Sessions | `src/components/session/` — `LineSession` (learn/drill/recall; a whole Learn hands on to the Drill on the same page), `QuizSession` (quiz, punish, review), `CheckpointSession` (a unit's Tests and Quizzes not yet passed, shuffled, each saved per chapter, at `/openings/<id>/checkpoint/<unit>`), `FreeSession`. |
| End screens | `components/session/Moment.tsx`, in `SessionFrame`'s `end`: what was done, the XP it earned counting up as the level bar fills (`momentSnapshot` reads the learner's standing when the session opens and once its save lands; badges and quests are left to FunNews), first tries, the best run, and one way on. Confetti only for a milestone (`src/lib/moments.ts`: a course or chapter finished, a chapter reaching a new crown level, a 7/14/30/50/100-day streak, a personal best beaten); the level-up card stays FunNews's, which holds its news until the session is over. A lesson, a quiz or a checkpoint hands on to what is left of today's plan (the day's lesson too, unless that is what it finished), else "Done for today", with the path's next thing beside it (`nextAfter` in `units.ts`, `afterLesson` in `today.ts`). Drill and Test ask each missed move once more before the results (`AgainRound.tsx`), after the run is saved and without saving anything, so XP and Recall grades are the run's own. |
| Recall | `src/lib/memory.ts` (FSRS scheduling, grades from behaviour), `src/lib/recall.ts` (cards and the runs that ask them), `src/lib/cards.ts` (the deck in `review_cards`), `RecallSession`. See below. |
| Looking back | `components/session/SessionBoard.tsx` is the board every session draws, plus the arrow keys, the buttons under it and the clickable move list. A session passes only the positions already reached, so stepping forward can't show the move it's about to ask for. |
| Sparring | `/play/spar`: the course against a club opponent that draws each move from `club/<id>.json` (`club-moves.py` in the `opening-research` skill), so common lines come up most and a move the course doesn't answer ends the game: "End of your prep", with the engine's reply drawn as an arrow and labelled as the engine's, not the course's (`answers` in the same file, from `exits.py`). `src/lib/spar.ts` makes the choices, `SparSession` plays them, fetching the book from `/api/spar/[id]` after the page loads (`forBrowser` keeps only what the game reads, `src/lib/pack.ts` writes each board once) and each position's wrong-move verdicts from `/api/spar/[id]/verdicts` as the learner reaches it; three lives, a book-depth score, personal bests in `spar_bests`. A course gets it by having the file. |
| Repertoire | `/repertoire/[id]`: the course's tree from one chair (`src/lib/repertoire.ts`, built on Recall's paths, fetched from `/api/repertoire/[id]` and packed like the sparring book), each move with the learner's memory below it, its club share and score, and the lesson that teaches it; a map of every learner position by move number. Club shares come from `content/club/<id>.json` when the scripts made one (`positions`, by position key or FEN, replies counted by SAN), else from the course's sideline rows. |
| Stats | `/stats`: practice per day, accuracy, the year, the deck by stability, retention and the ten weakest positions (`src/lib/stats.ts` is the pure part, `statsData.ts` the aggregates). "Practise these" runs them as a Recall round at `/stats/practice`. |
| Engine view | Every course gets the eval bar and move marks, because every ply ships a score (`src/content/evals/`): live in Learn and Watch, held at the learner's last move in Drill, Free, Guess and sparring, hidden in Test, Quiz and Recall until the move is answered (in Recall, until a scored wrong move moves it). Every course also ships `coaching/<id>.json`, so a wrong move gets the engine's verdict; a course whose file has sidelines also gets the "When they leave the line" section. Nothing is searched at runtime: `src/lib/engineView.ts` only presents what the scripts in the `opening-research` skill generated. A sideline is a `Line` with a `start`, so sessions, saves and Recall treat it like a chapter, with Learn and Drill only. |
| Your games | `src/lib/games.ts` walks a learner's imported Lichess and Chess.com games down the same tree free practice uses and finds where each left the course (pure, `tests/games.test.ts`). `gameSources.ts` reads the sites' responses, `gameImport.ts` fetches them (server only, one request at a time per site, one import per site every 10 minutes) and `gamePositions.ts` replays the moves with `chess.js` on the server so another move order into the course still counts. A move the learner had learned and missed in a game is due in Recall straight away (`bringForward`), and Recall labels the card with the game. Each game gets a prep report (`gamePrep.ts`, pure): who left the course first and where, both moves' shipped scores, the opponent's move with its club share and the engine's answer from `exits.py` where the course stops, and a Learn or Drill link that opens the chapter at the position (`?ply=`). Pages: `/games` (with every game's prep badge), `/games/<site>/<id>`, `/games/practice`. |
| Real play | `src/lib/gameTraps.ts` reads each trap course's bait off its own lines (the victim's first move the course marks a mistake where it also offers a sound one) and finds it in a game by position: sprung, sprung on you, or dodged. Imported games are checked on every read; a sparring game sends its path with the save and `playRecord.ts` checks it against the course and club moves before storing what it met in `spar_traps` (`010_play.sql`). The same record pays XP for imported games (`gameXp` in `xp.ts`). The album is `/traps/collection`. |
| Admin | `/admin`, `/admin/users`, `/admin/users/<id>` and `/admin/courses`: growth, retention, usage and one learner's activity, read-only and computed on each request. `src/lib/admin/data.ts` holds every read and the one definition of active (a practice session or a Recall answer, by UTC day), `metrics.ts` the pure arithmetic (`tests/admin.test.ts`). Only the user ids listed in `ADMIN_USER_IDS` (comma-separated, in `.env.production.local`) get in; anyone else gets the 404. QA accounts (`@example.test`) are left out unless the page is asked to include them. |
| Feedback | The Feedback button in the header and in every session's top bar opens a dialog (`components/feedback/`): a kind, a message and, if the learner wants, a screenshot of what they see, drawn from the page itself by `modern-screenshot` (no screen-sharing prompt) and sent as WebP or JPEG of about 300 KB at most. `/api/feedback` checks it all (`src/lib/feedback.ts`, pure, `tests/feedback.test.ts`): 2,000 characters with NULs and unpaired surrogates cleaned out of every field, a page path that stays on this site, a 512 KB image that is what its bytes say, 20 sends a day per learner and 200 MB of screenshots a day across everyone (past that a message is kept without its image). A send after the session has ended says so, and the draft waits in sessionStorage. With it go the page, the course, chapter and step its address names, the board's position, the screen, colour scheme, browser and the build's commit (`018_feedback.sql`, the image in its own table). `/admin/feedback` lists it by kind and status and marks it seen or done; the image is served only through the admin-gated `/api/admin/feedback/<id>/screenshot`. |
| Crowns | `src/lib/crowns.ts`: memory, apart from the steps. A move earns bronze, silver or gold by being found again (rating 2 or more in `review_log`) at least 1, 7 or 21 learner days after the answer before it, or after its Learn for the first; only answers since its last miss count, and the chapter wears its weakest move's level. Overdue moves keep their level: the course page names the next check (the chapter's earliest `due`) and nudges to Recall. The map node, the chapter panel and the course band open "How crowns work" (`components/ui/CrownHelp.tsx`). |
| Narration | `src/lib/speech.ts` turns course prose into what the coach says in Learn ("2.Bf4" → "bishop f4"); `scripts/narrate.ts` records it with Amazon Polly; `useNarration` plays it. See below. |
| Your day | Home's Your day card, the Recall page, the nav badge and every end screen read one plan (`src/lib/daily.ts`). It is recorded at the day's first read with a real timezone (`day_plans`, `017_day_plans.sql`): the positions due as the day began, the Recall rounds made of them, the day's lesson or checkpoint and the day's three quests. Then it is only ticked off (`today.ts`, pure, `tests/today.test.ts`): Recall answers fill the rounds, the lesson ticks when it is finished, anything else is an extra. A change of round size plans the day again only while no round is begun. |
| XP, badges, quests | `src/lib/xp.ts`, `achievements.ts`, `quests.ts` are the pure rules; `src/lib/fun.ts` reads them from the progress tables on every view. Stored (`008_fun.sql`) is only what can't be recomputed: when each badge tier and daily quest was earned, Rush scores, and the last level shown; the day's quests are kept in its plan (`day_plans`). `FunNews` asks for anything new on each page and after each save, and the server hands each item out once. |
| Companions | `/mascot`: six original characters drawn as inline SVG in `components/mascot/Mascot.tsx`, each wearing one more thing per rank (`src/lib/mascots.ts`, pure: the cast, the looks, their lines). Only the choice is stored (`mascot_choices`, `014_mascots.sql`); the look comes from the level. A choice the server can't take waits in localStorage and is sent on the next page. The header's profile button shows it, `SessionFrame`'s `cheer` lets it react on an end screen, and the level-up card shows the new look and makes a shareable PNG (`shareCard.ts`). |
| Opening Rush | `/play/rush`: `src/lib/rush.ts` picks positions from learned chapters (every chapter if none), `RushSession` plays them against the clock and saves a `rush` session per course, so the streak and stats count it. Not graded into Recall. |
| Auth | Better Auth, email + password, open sign-up. Every page requires an account (`src/proxy.ts`, then `requirePageUser`). |

## Running it

```bash
npm ci
npm run content           # build.py --emit, copied into trainer/content/
npm run db:up && npm run env:dev && npm run db:migrate
npm run dev               # http://localhost:3021
npm test                  # course model against trainer/content (or CONTENT_DIR)
```

## Appearance

Settings → Appearance picks the colour scheme (System, Light, Dark), the board and the piece set
for this browser. They live in the `theme`, `board` and `pieces` cookies (`src/lib/appearance.ts`),
not the database. A script in the root layout's `<head>` sets `data-theme` (always `light` or `dark`;
on System it follows the OS, live) and `data-board` on `<html>` before anything paints, and the
server reads `pieces` so boards render the chosen set. In `tokens.css`, dark values go in
`:root[data-theme='dark']` blocks and each board theme sets the `--sq-*` tokens on `[data-board]`.

## Piece images

The pieces are the SVGs in `public/pieces/`: the default set at the top, each other set in its own
folder (`PIECE_SETS` in `src/lib/pieces.ts`). The logo and the small icons outside boards always use
the default.

| Set | Folder | Author | Licence |
| --- | --- | --- | --- |
| Chessnut (default) | `public/pieces/` | Alexis Luengas, [chessnut-pieces](https://github.com/LexLuengas/chessnut-pieces), as shipped by Lichess | Apache 2.0, `public/pieces/LICENSE.txt` |
| Classic | `public/pieces/cburnett/` | Colin M.L. Burnett, [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces) | BSD (one of the three licences offered there), `public/pieces/cburnett/LICENSE.txt` |
| Fantasy | `public/pieces/fantasy/` | Maurizio Monge, [chess-art](https://github.com/maurimo/chess-art), as configured by Lichess | MIT, `public/pieces/fantasy/LICENSE.txt` |

At one device pixel per CSS pixel the browser's
antialiasing leaves their heavy outlines stair-stepped, so below 2x `Board` and `MiniBoard` draw
PNGs from a `<size>/` folder beside the SVGs instead, at a size 10-33% larger than the piece is drawn: the
browser's slight shrink is what smooths the edges (`src/lib/pieces.ts`, `usePieceRaster`). From 2x
up they keep the SVG. The PNGs are committed; after changing a piece SVG, a set or `PIECE_SIZES`, run
`npm run pieces` (sharp, 8x supersampled) and commit what it writes. The small piece icons outside
boards (logo, coach, side pawns) stay SVG.

## Production

|          | |
| -------- | --- |
| URL      | https://chesslab.dev (new.chesslab.dev, its first address, redirects there) |
| Server   | `next start` on :3020, systemd user unit `chesslab-trainer` (`deploy/systemd/`) |
| Database | `chesslab` on the shared Kursio RDS instance, role `chesslab`, over TLS |
| Settings | `.env.production.local` from `npm run env:prod` (Secrets Manager `chesslab/db-credentials`, `chesslab/app-secrets`); add `ADMIN_USER_IDS` by hand, which regenerating keeps, and restart |
| Network  | Worker `chesslab-trainer-edge` (`deploy/edge/`) on a `chesslab.dev/*` route (and the new.chesslab.dev custom domain, which redirects) → tunnel `chesslab` (`deploy/cloudflared/`, unit `chesslab-tunnel`) → :3020 |

The Worker exists because the tunnel's origin certificate covers `kursio.dev` only, so
`chesslab.dev` can't be a CNAME to the tunnel without a new `cloudflared tunnel login`. The
tunnel serves `chesslab-origin.kursio.dev`; the app 404s any request there without the Worker's
`x-chesslab-edge` secret.

## Recall

A card is a position where the learner has a move to find. Learn adds a chapter's cards to the
deck; every graded session after that — drill, test, quiz, punish, Recall itself — reschedules the
positions it asked with FSRS (`ts-fsrs`, 90% target retention, whole days). The learner never
grades themselves: found first time is Good, found after more than 15 s is Hard, missed or revealed
is Again, and a miss is due again the next day. Only the first graded attempt of a learner's day
moves a card, so repeating a line the same afternoon is practice, not evidence.

A round asks up to 20 due cards, most likely forgotten first. A chapter's Memory block on the course page
opens a round of that chapter alone (`/recall/session?course=<id>&chapter=<slug>`), which asks every
move of it that's due, names each by that chapter and goes on with its moves. Due cards on one line share a
**run**: the board replays the line from a few moves before the first of them and stops at each,
so a move is recalled where it's met over the board. Runs from different courses alternate. A miss
is played out on the board under a red cross, the eval bar moves to its shipped score (its verdict, else
the eval of the position it reaches; with neither the bar stays put) and the move is taken back for one more
try. Only the first try grades, so a find on the second is still Again (`judgeTry`). A second miss or "Show
me" shows the move and makes the learner play it, and the position is asked again two runs later until it's
found. The browser can't play a move it has no position for, so the page has the server replay each run with
`chess.js` and hand over the board after every wrong move (`recallMoves.ts`). Every card names its chapter, and
a missed one links to that chapter's Learn, opened just before the move (`/openings/<id>/<chapter>/learn?ply=<ply>`). A
card counts as long-term memory once its stability reaches 21 days.

A learner can take a course out of daily Recall (a pause: `course_pauses`, `019_course_pauses.sql`) with
its switch (`RecallSwitch`), on the course band or in the Recall page's "Courses in Recall" list; the
app's words for it are in `inRecall.ts`, "in Recall" and "out of Recall" everywhere. Its cards stay
in the deck untouched, with its progress and crowns, but `roundCards` leaves it out, so the daily round,
every count of what is due and every suggestion of what to do next (the day's lesson, tomorrow's,
quests) skip it; a position it shares with a course still in daily practice is asked through that
course. What it has waiting is `heldCards`: its page counts them, and its own round and its chapters'
Recall still ask them, as anything the learner opens on purpose plays and grades as normal. Pausing
or resuming before the day is begun (`isDayBegun`) records the day again; after that the rounds stay,
and a lesson of the paused course lends its slot to the next thing of a course still in daily practice
(unless the backlog would hold that back) and gets it back on resume. With no stand-in it stays
recorded but hidden, and the first lesson finished today counts as the day's (`replanForPause`,
`dayLesson` in `today.ts`). Starting a course over drops its lessons from today's record. The quests
stay while the day keeps its shape (a round or not, a lesson or not); a new shape, from a pause, a
reset or a new round size, gets quests that fit it, keeping every quest cleared today and as many of
the others as still apply, so undoing the change brings the same quests back (`questsAfter`).

One learned lesson can go out of daily Recall too (`lesson_pauses`, `021_lesson_pauses.sql`), with the
same switch on a learned chapter's Memory block and on a learned sideline's detail in When they leave.
A lesson teaches the cards its Learn put in the deck; a card no learned lesson's Learn teaches (a
deviation met in a Drill) is taught by the learned chapters Recall names it by (`teachersOf` in
`recall.ts`). A card leaves the daily round when every learned lesson of its course that teaches it is
switched off (`lessonHold` in `round.ts`), so a move another learned chapter in Recall also teaches
stays in; it then counts nowhere a due move counts, and waits in `heldCards`, where the lesson's own
round (`/recall/session?course=<id>&chapter=<slug>`, a sideline's slug included) still asks it. A
lesson's due count is every due move it teaches, what that round asks, in Recall or not. The Recall
page lists each lesson out under its course (one switched back on stays listed for the visit), and
Home's out-of-Recall line counts them. A lesson's switch is about Recall only: the path, the day's
lesson and the quests don't read it.

When more is due than a round asks, the round takes the cards a learned chapter's Learn put in the deck
first, and the places left go to cards only a sideline or a deviation teaches, each group most urgent
first (`chaptersFirst`). Every card's header names a learned lesson that teaches it and the day the
first of them was learned; once the question is answered or shown, it links to that lesson on the
course page (a chapter opened in the Full map, a sideline's row opened at `?tab=leave&line=<slug>`). A
sideline goes by one name everywhere, `sidelineName`: its own where the data has one, else its
lesson's ("1...c5 after 1.d4"); an own name two sidelines of a course share gets the lesson's after it.
Its rows list most common first by the club games that reach the move, not by its share at that point.

Lines learned before Recall existed get their cards on the learner's next visit (`syncDeck`),
seeded from `position_misses`. Every answer that moves a card (a card's first graded attempt of the learner's day) is kept in `review_log`,
so FSRS's parameters can be fitted to these learners later, and crowns read it.

## Narration

Learn is read aloud by a recorded coach, in the voice and speed the learner picks in Settings.
Recording is off: nothing records on deploy, and `npm run narrate` refuses to call Polly unless
`NARRATION_RECORD=1` is set for that run. The clips already on disk keep playing, and a line with no
clip plays silent. With the opt-in set, `npm run narrate` records every clip that isn't on disk yet for the courses in `NARRATED`
(`src/lib/speech.ts`), each in the voices it lists (less any line in `SKIPPED`): the first four in
all three, a new course in Brian's alone, with Polly's
neural engine through the machine's AWS credentials. Clips are named by a hash of voice and the words spoken (not the
punctuation), so a run after a content edit records only the sentences whose words changed, and the server offers a session only the clips that
exist — an unrecorded line plays silent. Spending is capped per course: `narration/ledger.json` keeps the running total and each
course's spend (the first four courses spent theirs together, before the split, and share one
budget), and a course whose clips would pass `NARRATION_BUDGET_USD` (default $5) records nothing
while the others go on. `--dry-run` prints the clips and the cost course by course, `--course <id>`
limits a run to one. When a learner's voice hasn't read a course, Learn plays Brian's (then any
recorded voice), and Settings names the courses only Brian reads. Clips live in `narration/` (or `NARRATION_DIR`), are
generated and never committed, and are served by `/api/narration/[voice]/[clip]` to signed-in
learners. The deploy does not run `narrate`.

Deploy with `npm run deploy:prod` from the main checkout's `trainer/` (run `npm run db:migrate:prod`
first when a migration is pending): it recompiles the course, builds into a staging folder and
swaps it in, rolling back if the server doesn't answer.
