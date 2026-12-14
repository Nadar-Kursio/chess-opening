import { z } from 'zod';

/* What a learner sends from the Feedback button, and the rules the server holds it to. Pure, so
   tests/feedback.test.ts pins them down; feedbackData.ts stores it and /api/feedback takes it. */

export const FEEDBACK_KINDS = { bug: 'Bug', idea: 'Idea', content: 'Chess content', other: 'Other' } as const;
export type FeedbackKind = keyof typeof FEEDBACK_KINDS;
export const KIND_IDS = Object.keys(FEEDBACK_KINDS) as FeedbackKind[];

export const FEEDBACK_STATUSES = { new: 'New', seen: 'Seen', done: 'Done' } as const;
export type FeedbackStatus = keyof typeof FEEDBACK_STATUSES;
export const STATUS_IDS = Object.keys(FEEDBACK_STATUSES) as FeedbackStatus[];

export const isKind = (v: string): v is FeedbackKind => Object.hasOwn(FEEDBACK_KINDS, v);
export const isStatus = (v: string): v is FeedbackStatus => Object.hasOwn(FEEDBACK_STATUSES, v);

/** Characters in a message; the migration checks the same number. */
export const MESSAGE_MAX = 2000;
/** The browser aims below 300 KB and can't realistically pass this; the server refuses past it. */
export const SCREENSHOT_MAX_BYTES = 512 * 1024;
/** Screenshot bytes kept across every learner in any 24 hours: sign-up is open, so the per-learner
    limit alone doesn't bound what the database takes in. Past it a message is kept without its image. */
export const SCREENSHOT_DAY_BUDGET = 200 * 1024 * 1024;
/** Room in a request for the form's text fields beside the screenshot. */
export const FORM_MAX_BYTES = SCREENSHOT_MAX_BYTES + 64 * 1024;
/** Sends per learner in any 24 hours. */
export const DAILY_LIMIT = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Postgres can store neither a NUL nor (in jsonb) an unpaired surrogate: text loses both before
    it is checked, so a crafted field is refused or cleaned, never a failed insert. */
const clean = (s: string) => s.replaceAll('\u0000', '').toWellFormed();
const Text = z.string().transform(clean);
const CONTROL = /[\u0000-\u001f\u007f]/;
const SITE = 'http://site.invalid';

/** A path as a link on this site (path and query), or null when it would lead anywhere else. The
    URL parser drops tabs and newlines, so `/\t/evil.test` would otherwise reach evil.test. */
export function sitePath(path: string) {
  if (!path.startsWith('/') || /^\/[/\\]/.test(path) || CONTROL.test(path) || !URL.canParse(path, SITE)) return null;
  const url = new URL(path, SITE);
  return url.origin === SITE ? url.pathname + url.search : null;
}

const Board = z.string().regex(/^[.pnbrqkPNBRQK]{64}$/);
const Size = z.coerce.number().int().min(1).max(20_000);

/** The dialog's fields, as strings the way FormData carries them; a missing field is left out. */
export const FeedbackForm = z.object({
  kind: z.enum(KIND_IDS),
  // Cleaned before the length is counted.
  message: Text.transform((s) => s.trim())
    .pipe(z.string().min(1, 'Write a few words first.').max(MESSAGE_MAX, `Keep it under ${MESSAGE_MAX} characters.`)),
  path: Text.pipe(z.string().max(1000).refine((p) => sitePath(p) !== null)),
  url: Text.pipe(
    z
      .string()
      .max(2000)
      .refine((s) => !CONTROL.test(s) && URL.canParse(s) && /^https?:$/.test(new URL(s).protocol)),
  ).optional(),
  title: Text.pipe(z.string().max(200)).optional(),
  board: Board.optional(),
  toMove: z.enum(['w', 'b']).optional(),
  width: Size.optional(),
  height: Size.optional(),
  dpr: z.coerce.number().min(0.1).max(10).optional(),
  scheme: z.enum(['light', 'dark']).optional(),
});
export type FeedbackFields = z.infer<typeof FeedbackForm>;

/** The text fields of a posted form, empty ones dropped so they read as missing. */
export function formFields(form: FormData) {
  const fields: Record<string, string> = {};
  for (const [key, value] of form) {
    if (typeof value === 'string' && value !== '') fields[key] = value;
  }
  return fields;
}

export type ImageType = 'image/webp' | 'image/jpeg' | 'image/png';

/** What an image's first bytes say it is, whatever the upload claims. */
export function sniffImage(bytes: Uint8Array): ImageType | null {
  const at = (i: number, ...want: number[]) => want.every((b, k) => bytes[i + k] === b);
  if (at(0, 0xff, 0xd8, 0xff)) return 'image/jpeg';
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return 'image/png';
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  return null;
}

/** Why a screenshot is refused, or its type: within the cap, an image by its bytes, and the type it was sent as. */
export function checkScreenshot(declared: string, bytes: Uint8Array): { mime: ImageType } | { error: string; status: 413 | 415 } {
  if (bytes.length > SCREENSHOT_MAX_BYTES) return { error: 'That screenshot is too large to send.', status: 413 };
  const mime = sniffImage(bytes);
  if (!mime || mime !== declared) return { error: 'The screenshot is not an image we can take.', status: 415 };
  return { mime };
}

/** Where on the course a path is, read from the address alone; the server checks the names exist. */
export interface Place {
  course?: string;
  chapter?: string;
  step?: string;
  unit?: string;
  mode?: string;
}

const OPENING_MODES = new Set(['practice', 'punish', 'review', 'shuffle']);

export function placeOf(path: string): Place {
  const url = new URL(path, SITE);
  // A segment decoded into a control character (`%00`) stays as it was sent.
  const plain = (raw: string, decoded: string) => (CONTROL.test(decoded) ? raw : decoded);
  const parts = url.pathname.split('/').filter(Boolean).map((p) => {
    try {
      return plain(p, decodeURIComponent(p));
    } catch {
      return p;
    }
  });
  const [head, id, a, b] = parts;
  if (head === 'openings' && id) {
    if (!a) return { course: id };
    if (a === 'checkpoint') return { course: id, mode: 'checkpoint', ...(b ? { unit: b } : {}) };
    if (a === 'games') return { course: id, mode: 'games' };
    if (OPENING_MODES.has(a)) return { course: id, mode: a };
    return { course: id, chapter: a, ...(b ? { step: b } : {}) };
  }
  if (head === 'play' && id === 'spar' && a) return { course: a, mode: 'spar' };
  if (head === 'repertoire' && id) return { course: id, mode: 'repertoire' };
  if (head === 'recall') {
    const param = (name: string) => {
      const value = url.searchParams.get(name);
      return value && !CONTROL.test(value) ? clean(value) : null;
    };
    const course = param('course');
    const chapter = param('chapter');
    return { mode: 'recall', ...(course ? { course } : {}), ...(course && chapter ? { chapter } : {}) };
  }
  return {};
}

/** A FEN's first two fields from the app's 64-square board (rank 8 first, "." empty). */
export function fenOf(board: string, toMove?: 'w' | 'b') {
  const ranks: string[] = [];
  for (let r = 0; r < 8; r++) {
    let rank = '';
    let empty = 0;
    for (const ch of board.slice(r * 8, r * 8 + 8)) {
      if (ch === '.') empty++;
      else {
        rank += (empty || '') + ch;
        empty = 0;
      }
    }
    ranks.push(rank + (empty || ''));
  }
  return toMove ? `${ranks.join('/')} ${toMove}` : ranks.join('/');
}

/** What the rate limit allows given when the learner's recent sends were: how many are left in
    the 24 hours before `now`, and when the next one frees up if none are. */
export function sendsLeft(sentAt: Date[], now: Date) {
  const since = now.getTime() - DAY_MS;
  const recent = sentAt.map((d) => d.getTime()).filter((t) => t > since).sort((x, y) => x - y);
  const left = Math.max(0, DAILY_LIMIT - recent.length);
  return { left, freeAt: left ? null : new Date(recent[recent.length - DAILY_LIMIT] + DAY_MS) };
}

/** Whether a screenshot still fits the day's budget, given the bytes every learner's kept in the last 24 hours. */
export const screenshotFits = (keptToday: number, bytes: number) => keptToday + bytes <= SCREENSHOT_DAY_BUDGET;

/** How long until `at`, in words a learner can act on. */
export function waitWords(at: Date, now: Date) {
  const minutes = Math.ceil((at.getTime() - now.getTime()) / 60_000);
  if (minutes <= 1) return 'in a minute';
  if (minutes < 60) return `in ${minutes} minutes`;
  const hours = Math.ceil(minutes / 60);
  return hours === 1 ? 'in an hour' : `in ${hours} hours`;
}

/** A message on one line, cut at a word for the admin list. */
export function preview(message: string, max = 120) {
  const flat = message.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s.,;:]+$/, '')}…`;
}

/** What is kept beside each message, from the page and from the request. */
export interface FeedbackContext {
  path: string;
  url?: string;
  title?: string;
  course?: { id: string; name: string | null };
  chapter?: { slug: string; name: string | null };
  step?: string;
  unit?: string;
  mode?: string;
  board?: string;
  fen?: string;
  viewport?: { width: number; height: number; dpr?: number };
  scheme?: 'light' | 'dark';
  userAgent?: string;
  commit?: string;
}

/** The context to store: the page's fields, the place its path names (with the names the course
    gives them, null where the course doesn't know one) and what the server knows itself. */
export function buildContext(
  f: FeedbackFields,
  server: { userAgent?: string | null; commit?: string | null },
  names: { course: (id: string) => string | null; chapter: (course: string, slug: string) => string | null },
): FeedbackContext {
  const place = placeOf(f.path);
  const courseName = place.course ? names.course(place.course) : null;
  return {
    path: f.path,
    ...(f.url ? { url: f.url } : {}),
    ...(f.title ? { title: f.title } : {}),
    ...(place.course ? { course: { id: place.course, name: courseName } } : {}),
    ...(place.course && place.chapter
      ? { chapter: { slug: place.chapter, name: courseName === null ? null : names.chapter(place.course, place.chapter) } }
      : {}),
    ...(place.step ? { step: place.step } : {}),
    ...(place.unit ? { unit: place.unit } : {}),
    ...(place.mode ? { mode: place.mode } : {}),
    ...(f.board ? { board: f.board, fen: fenOf(f.board, f.toMove) } : {}),
    ...(f.width && f.height ? { viewport: { width: f.width, height: f.height, ...(f.dpr ? { dpr: f.dpr } : {}) } } : {}),
    ...(f.scheme ? { scheme: f.scheme } : {}),
    ...(server.userAgent ? { userAgent: clean(server.userAgent.slice(0, 500)) } : {}),
    ...(server.commit ? { commit: server.commit } : {}),
  };
}
