import 'server-only';
import { cache } from 'react';
import { query, queryOne } from './db';
import { getFun } from './fun';
import { dayIn, learnerTimezone } from './progress';
import { outfitFor, unlockedItems, unseenItems, type Earned, type Pick, type Slot } from './wardrobe';

/* Hop's wardrobe for one learner: what they've earned, read from the tables the app already keeps,
   and what they picked (hop_outfits). */

export const getWardrobe = cache(async (userId: string) => {
  const tz = await learnerTimezone();
  const today = dayIn(tz);
  const [fun, row, days] = await Promise.all([
    getFun(userId),
    queryOne<{ head: Pick; neck: Pick; back: Pick; seen: Earned | null; level_seen: number | null }>(
      `select o.head, o.neck, o.back, o.seen, f.level_seen
         from (select $1::text as user_id) u
         left join hop_outfits o on o.user_id = u.user_id
         left join fun_state f on f.user_id = u.user_id`,
      [userId],
    ),
    query<{ day: string }>(`select distinct day from practice_sessions where user_id = $1`, [userId]),
  ]);
  const seen = row?.seen ?? {};
  const picks = { head: row?.head ?? null, neck: row?.neck ?? null, back: row?.back ?? null };
  const earned = unlockedItems({
    today,
    playedDays: days.map((d) => d.day),
    level: Math.max(fun.level.level, row?.level_seen ?? 0),
    crowned: Object.values(fun.crowns).filter((level) => level > 0).length,
    badges: fun.badges,
    seen,
  });
  return { today, earned, seen, picks, outfit: outfitFor(earned, picks), unseen: unseenItems(earned, seen) };
});

export type Wardrobe = Awaited<ReturnType<typeof getWardrobe>>;

export async function savePick(userId: string, slot: Slot, pick: Pick) {
  // The slot is one of three fixed column names, checked by the caller's schema.
  await query(
    `insert into hop_outfits (user_id, ${slot}) values ($1, $2)
     on conflict (user_id) do update set ${slot} = excluded.${slot}, updated_at = now()`,
    [userId, pick],
  );
}

/** Marks every piece the learner has earned as shown, keeping the day each was first seen. */
export async function saveSeen(userId: string, seen: Earned) {
  await query(
    `insert into hop_outfits (user_id, seen) values ($1, $2)
     on conflict (user_id) do update set seen = excluded.seen || hop_outfits.seen, updated_at = now()`,
    [userId, JSON.stringify(seen)],
  );
}
