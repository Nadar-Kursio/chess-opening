#!/usr/bin/env node
/* Walks one course in a real browser against a LOCAL QA server, the way a new learner would, and
   fails on anything a learner would hit: a console error, a page that scrolls sideways, a chapter
   move the board does not take, a session that never ends.

     node scripts/qa-course.mjs carokann --port 3073 --out /path/to/shots [--all-views] [--steps learn,drill] [--chapters a6,c5]

   A fresh account (signed up on the QA server) plays every chapter's Learn, Drill and Test and the
   Quiz, answering from the emitted course JSON in content/ (npm run content first): the moves are the
   build's, never computed here. Then the course page and /repertoire/<id>. The chapters are played at
   390x664 in light; the pages, and the first chapter's Learn, are also shot at 320x568 and 1280x800 and
   in dark, so every width and both colour schemes are looked at (--all-views plays every chapter in
   all six). Screenshots go to --out: read them.

   A QA account must never land in production, so it refuses the live and beta ports (3020, 3030),
   and it signs up only on a server it can show is this checkout's: the process listening on --port
   runs from this trainer/ folder (its /proc/<pid>/cwd), and the .env.production.local that `next
   start` reads there points at the local database (localhost:5520). Playwright is not a dependency
   of the repo: PLAYWRIGHT_CORE and CHROMIUM point at an install (the defaults are this box's). */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, realpathSync } from 'node:fs';
import path from 'node:path';

const PLAYWRIGHT = process.env.PLAYWRIGHT_CORE ?? '/home/ec2-user/kursio/kursio-content-generator/node_modules/playwright-core/index.mjs';
const CHROMIUM = process.env.CHROMIUM ?? `${process.env.HOME}/.cache/ms-playwright/chromium-1243/chrome-linux-arm64/chrome`;
const STEPS = ['learn', 'drill', 'recall', 'quiz'];
const PRODUCTION_PORTS = ['3020', '3030'];
const VIEWS = [
  [390, 664],
  [320, 568],
  [1280, 800],
];

function args() {
  const argv = process.argv.slice(2);
  const take = (name, fallback) => {
    const i = argv.indexOf(name);
    return i < 0 ? fallback : argv[i + 1];
  };
  const id = argv.find((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'));
  if (!id) throw new Error('usage: qa-course.mjs <course id> --port <port> --out <folder> [--all-views] [--steps learn,drill,recall,quiz]');
  return {
    id,
    port: take('--port', '3073'),
    out: take('--out', path.join(process.cwd(), '..', '.qa', id)),
    steps: take('--steps', STEPS.join(',')).split(','),
    allViews: argv.includes('--all-views'),
    chapters: take('--chapters', '').split(',').filter(Boolean),
  };
}

function localDatabaseOnly(port) {
  if (PRODUCTION_PORTS.includes(port)) throw new Error(`port ${port} is the live or beta trainer, on the production database: refusing`);
  const listening = execFileSync('ss', ['-ltnpH', `sport = :${port}`], { encoding: 'utf8' });
  const pid = listening.match(/pid=(\d+)/)?.[1];
  if (!pid) throw new Error(`nothing this user owns is listening on ${port}: start the QA server first (next start -p ${port})`);
  const served = realpathSync(`/proc/${pid}/cwd`);
  console.log(`server on ${port}: pid ${pid}, running from ${served}`);
  if (served !== realpathSync(process.cwd())) throw new Error(`the server on ${port} runs from ${served}, not this trainer/: refusing`);
  const env = readFileSync(path.join(process.cwd(), '.env.production.local'), 'utf8');
  const url = env.match(/^DATABASE_URL=["']?([^"'\n]+)/m)?.[1] ?? '';
  const host = url.match(/@([^/]+)\//)?.[1] ?? '(none)';
  console.log(`database host: ${host}`);
  if (host !== 'localhost:5520') throw new Error('.env.production.local does not point at the local database (localhost:5520): refusing to sign up a QA account');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const toMove = (p) => (p.san === '' ? 'w' : p.turn === 'w' ? 'b' : 'w');

/** Every move the course teaches from each position, from the learner's chair: chapters and the
    answers to the opponent's deviations. Keyed like the trainer keys a position. */
function answers(op, only = null) {
  const out = new Map();
  const add = (key, ply) => {
    const list = out.get(key) ?? [];
    if (!list.includes(ply.from + ply.to)) list.push(ply.from + ply.to);
    out.set(key, list);
  };
  for (const line of only ? [only] : op.lines) {
    const you = (line.side ?? op.orientation) === 'white' ? 'w' : 'b';
    line.plies.forEach((p, i) => {
      const next = line.plies[i + 1];
      if (next && next.turn === you && next.from) add(p.fen + toMove(p), next);
    });
  }
  if (only) return out;
  const you = op.orientation === 'white' ? 'w' : 'b';
  for (const set of op.branchsets ?? []) {
    for (const br of set) {
      br.plies.forEach((p, i) => {
        const next = br.plies[i + 1];
        if (next && next.turn === you && next.from) {
          add(p.fen + toMove(p), next);
          // The quiz names the deviation it asks about ("Black played 4...Bf5"): its answer first.
          if (i === 0) add(`${p.fen}${toMove(p)}:${p.num}`, next);
        }
      });
    }
  }
  return out;
}

async function main() {
  const opts = args();
  localDatabaseOnly(opts.port);
  const op = JSON.parse(readFileSync(path.join(process.cwd(), 'content', 'openings', `${opts.id}.json`), 'utf8'));
  const taught = answers(op);
  const base = `http://localhost:${opts.port}`;
  mkdirSync(opts.out, { recursive: true });
  const { chromium } = await import(PLAYWRIGHT);
  const browser = await chromium.launch({ executablePath: CHROMIUM, args: ['--disable-dev-shm-usage'] });
  const problems = [];
  const played = { sessions: 0, moves: 0 };

  const signup = await browser.newContext();
  const email = `qa-${opts.id}-${Date.now()}@example.test`;
  const res = await signup.request.post(`${base}/api/auth/sign-up/email`, {
    data: { email, password: 'correct-horse-battery-9', name: 'QA walker' },
    headers: { origin: base },
  });
  if (!res.ok()) throw new Error(`sign-up answered ${res.status()}: is the QA server up on ${opts.port}?`);
  const state = await signup.storageState();
  await signup.close();

  async function view(width, height, scheme) {
    const ctx = await browser.newContext({ storageState: state, viewport: { width, height }, colorScheme: scheme, baseURL: base });
    await ctx.addInitScript(() => localStorage.setItem('chesslab.mascot.later', '1'));
    const page = await ctx.newPage();
    const tag = `${width}-${scheme}`;
    page.on('console', (m) => m.type() === 'error' && problems.push(`${tag} ${page.url()}: console: ${m.text()}`));
    page.on('pageerror', (e) => problems.push(`${tag} ${page.url()}: ${e}`));
    return { ctx, page, tag };
  }

  const shot = async ({ page, tag }, name) => {
    for (const b of await page.locator('button[aria-label="Dismiss"]').all()) await b.click().catch(() => {});
    await sleep(250);
    await page.screenshot({ path: path.join(opts.out, `${tag}-${name}.png`) });
    const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    if (scroll > inner) problems.push(`${tag} ${name}: scrolls sideways (${scroll} > ${inner})`);
  };

  const boardKey = (page, side) =>
    page.$$eval(
      '.board [data-sq]',
      (els, you) => {
        const at = {};
        for (const e of els) {
          const m = (e.querySelector('img.piece')?.getAttribute('src') ?? '').match(/\/([wb])([PNBRQK])\.(svg|png)$/);
          at[e.dataset.sq] = m ? (m[1] === 'w' ? m[2] : m[2].toLowerCase()) : '.';
        }
        let s = '';
        for (let rank = 8; rank >= 1; rank--) for (const f of 'abcdefgh') s += at[f + rank] ?? '.';
        return s + you;
      },
      side,
    );

  const click = async (page, sq) => {
    const box = await page.locator(`.board [data-sq="${sq}"]`).first().boundingBox();
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await sleep(60);
  };

  /** Plays one session to its end screen: the taught move whenever the board is live (the chapter's
      own first, then the course's others, the next one after a "Try again"), the primary button
      (Continue, Finish, and Play it back once Learn ends on "Line learned") whenever it waits. */
  async function session(v, slug, step, side, line) {
    const own = answers(op, line);
    const tried = new Map();
    let last = null;
    await v.page.goto(`/openings/${opts.id}/${slug}/${step}`);
    await v.page.waitForSelector('.session', { timeout: 20000 });
    played.sessions++;
    let idle = 0;
    let wrong = 0;
    let unknown = 0;
    for (let tick = 0; tick < 2000; tick++) {
      if (await v.page.locator('.session--ended').count()) return true;
      const again = v.page.locator('.session__foot button', { hasText: 'Try again' });
      if (await again.count()) {
        // Another chapter's move from the same position: the quiz wants this chapter's. Next one.
        // Counted once per move played: the button lingers for a render after the click.
        if (last) tried.set(last, (tried.get(last) ?? 0) + 1);
        last = null;
        if (++wrong > 20) {
          problems.push(`${v.tag} ${slug}/${step}: the session keeps grading the course's moves as wrong`);
          await shot(v, `${slug}-${step}-wrong`);
          return false;
        }
        await again.first().click();
        await sleep(300);
        continue;
      }
      const live = await v.page.locator('.board--live').count();
      if (live) {
        const key = await boardKey(v.page, side);
        const asked = step === 'quiz' ? (await v.page.locator('.session__foot').innerText().catch(() => '')).match(/played (\S+?)(?: instead|$|\s)/)?.[1] : null;
        const moves = [...new Set([...(taught.get(`${key}:${asked}`) ?? []), ...(own.get(key) ?? []), ...(taught.get(key) ?? [])])];
        const move = moves[tried.get(key) ?? 0];
        if (!move && ++unknown < 15) {
          await sleep(300);         // a wrong try is taken back after its feedback, not at once
          continue;
        }
        if (!move) {
          problems.push(`${v.tag} ${slug}/${step}: no move the course teaches is accepted at ${key} (tried ${moves.join(', ') || 'none'})`);
          await shot(v, `${slug}-${step}-lost`);
          return false;
        }
        last = key;
        unknown = 0;
        await click(v.page, move.slice(0, 2));
        await click(v.page, move.slice(2, 4));
        played.moves++;
        await sleep(400);
        idle = 0;
        continue;
      }
      const go = v.page.locator('.session__foot .btn--primary', { hasText: /^(Continue|Finish|Next|Start|Got it|Play it back)/ });
      if (await go.count()) {
        await go.first().click().catch(() => {});
        await sleep(300);
        continue;
      }
      if (++idle > 150) {
        problems.push(`${v.tag} ${slug}/${step}: nothing to do for 30 s and no end screen`);
        await shot(v, `${slug}-${step}-stuck`);
        return false;
      }
      await sleep(200);
    }
    problems.push(`${v.tag} ${slug}/${step}: did not end`);
    return false;
  }

  const chapters = op.lines.filter((l) => l.slug && (!opts.chapters.length || opts.chapters.includes(l.slug)));
  const combos = [];
  for (const scheme of ['light', 'dark']) for (const [w, h] of VIEWS) combos.push([w, h, scheme]);
  for (const [w, h, scheme] of combos) {
    const v = await view(w, h, scheme);
    const walkAll = opts.allViews || (w === 390 && scheme === 'light');
    for (const [name, url] of [
      ['course', `/openings/${opts.id}`],
      ['repertoire', `/repertoire/${opts.id}`],
    ]) {
      await v.page.goto(url);
      await sleep(1500);
      await shot(v, name);
    }
    for (const line of walkAll ? chapters : chapters.slice(0, 1)) {
      const side = (line.side ?? op.orientation) === 'white' ? 'w' : 'b';
      for (const step of walkAll ? opts.steps : ['learn']) {
        const ok = await session(v, line.slug, step, side, line);
        await shot(v, `${line.slug}-${step}${ok ? '' : '-failed'}`);
      }
    }
    await v.ctx.close();
  }
  await browser.close();

  console.log(`${opts.id}: ${chapters.length} chapters, ${played.sessions} sessions, ${played.moves} moves played, screenshots in ${opts.out}`);
  if (problems.length) {
    console.log(`${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
    process.exit(1);
  }
  console.log('no console errors, no sideways scroll, every session reached its end screen');
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
