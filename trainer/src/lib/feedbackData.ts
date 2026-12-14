import 'server-only';
import { query, queryOne, transaction } from './db';
import { screenshotFits, sendsLeft, type FeedbackContext, type FeedbackKind, type FeedbackStatus, type ImageType } from './feedback';

/* Feedback in the database (018_feedback.sql): the learner's send, and the admin pages' reads. The
   admin reads leave QA accounts out unless asked, like every other admin read. */

const QA_EMAILS = '%@example.test';
/** The admin list shows this many, newest first. */
export const LIST_MAX = 200;

export interface Screenshot {
  mime: ImageType;
  bytes: Uint8Array;
}

/** Stores one send, or says when the learner may send again. The count and the insert share a
    per-learner lock, so two sends at once can't both take the last place; a screenshot is weighed
    against the day's budget for everyone under one more lock, taken second so the order never
    crosses. Past the budget the message is kept without its image. */
export async function saveFeedback(
  userId: string,
  item: { kind: FeedbackKind; message: string; context: FeedbackContext },
  shot: Screenshot | null,
): Promise<{ id: number; keptScreenshot: boolean } | { freeAt: Date }> {
  return transaction(async (client) => {
    await client.query(`select pg_advisory_xact_lock(hashtext('feedback:' || $1))`, [userId]);
    const { rows: sent } = await client.query<{ created_at: Date }>(
      `select created_at from feedback where user_id = $1 and created_at > now() - interval '1 day'`,
      [userId],
    );
    const { left, freeAt } = sendsLeft(
      sent.map((r) => r.created_at),
      new Date(),
    );
    if (!left) return { freeAt: freeAt! };
    if (shot) {
      await client.query(`select pg_advisory_xact_lock(hashtext('feedback:screenshots'))`);
      const {
        rows: [{ kept }],
      } = await client.query<{ kept: string }>(
        `select coalesce(sum(s.bytes), 0) as kept from feedback_screenshots s join feedback f on f.id = s.feedback_id
          where f.created_at > now() - interval '1 day'`,
      );
      if (!screenshotFits(Number(kept), shot.bytes.length)) shot = null;
    }
    const {
      rows: [{ id }],
    } = await client.query<{ id: string }>(
      `insert into feedback (user_id, kind, message, context, has_screenshot) values ($1, $2, $3, $4, $5) returning id`,
      [userId, item.kind, item.message, item.context, !!shot],
    );
    if (shot) {
      await client.query(`insert into feedback_screenshots (feedback_id, mime, bytes, image) values ($1, $2, $3, $4)`, [
        id,
        shot.mime,
        shot.bytes.length,
        Buffer.from(shot.bytes),
      ]);
    }
    return { id: Number(id), keptScreenshot: !!shot };
  });
}

export interface FeedbackRow {
  id: number;
  userId: string;
  name: string;
  email: string;
  createdAt: Date;
  kind: FeedbackKind;
  status: FeedbackStatus;
  message: string;
  context: FeedbackContext;
  hasScreenshot: boolean;
}

const COLUMNS = `f.id::int as id, f.user_id as "userId", u.name, u.email, f.created_at as "createdAt", f.kind, f.status,
                 f.message, f.context, f.has_screenshot as "hasScreenshot"`;

/** The newest feedback first, narrowed to a kind and a status when given. */
export async function feedbackList({ kind, status, withQa = false }: { kind?: FeedbackKind | null; status?: FeedbackStatus | null; withQa?: boolean }) {
  const params: unknown[] = [];
  const where = [withQa ? 'true' : `u.email not like '${QA_EMAILS}'`];
  if (kind) where.push(`f.kind = $${params.push(kind)}`);
  if (status) where.push(`f.status = $${params.push(status)}`);
  return query<FeedbackRow>(
    `select ${COLUMNS} from feedback f join "user" u on u.id = f.user_id
      where ${where.join(' and ')} order by f.created_at desc, f.id desc limit ${LIST_MAX}`,
    params,
  );
}

/** How many of each status there are, for the filters and the admin home. */
export async function feedbackCounts(withQa = false) {
  const rows = await query<{ status: FeedbackStatus; n: number }>(
    `select f.status, count(*)::int as n from feedback f join "user" u on u.id = f.user_id
      where ${withQa ? 'true' : `u.email not like '${QA_EMAILS}'`} group by 1`,
  );
  const counts: Record<FeedbackStatus, number> = { new: 0, seen: 0, done: 0 };
  for (const r of rows) counts[r.status] = r.n;
  return counts;
}

export async function feedbackItem(id: number) {
  return queryOne<FeedbackRow>(`select ${COLUMNS} from feedback f join "user" u on u.id = f.user_id where f.id = $1`, [id]);
}

export async function feedbackScreenshot(id: number) {
  return queryOne<{ mime: ImageType; image: Buffer }>(`select mime, image from feedback_screenshots where feedback_id = $1`, [id]);
}

export async function setFeedbackStatus(id: number, status: FeedbackStatus) {
  await query(`update feedback set status = $2 where id = $1`, [id, status]);
}
