import 'server-only';
import { cache } from 'react';
import { query, queryOne } from './db';
import { getFun } from './fun';
import { newlyEarned, outfitFor, unlockedItems, unseenItems, type Earned, type Pick, type Slot } from './wardrobe';

/* Hop's wardrobe for one learner: the rules read from what getFun already has, what hop_outfits
   recorded as earned and picked, and any piece earned just now recorded on the spot. */

export const getWardrobe = cache(async (userId: string) => {
  const [fun, row] = await Promise.all([
    getFun(userId),
    // level_seen is the highest level ever reached: a course reset can lower today's level.
    queryOne<{ head: Pick; neck: Pick; back: Pick; earned: Earned | null; seen: string[] | null; level_seen: number | null }>(
      `select o.head, o.neck, o.back, o.earned, o.seen, f.level_seen
       from (select $1::text as user_id) u
       left join hop_outfits o using (user_id)
       left join fun_state f using (user_id)`,
      [userId],
    ),
  ]);
  const recorded = row?.earned ?? {};
  const earned = unlockedItems({
    today: fun.day,
    playedDays: fun.playedDays,
    level: Math.max(fun.level.level, row?.level_seen ?? 0),
    crowned: Object.values(fun.crowns).filter((level) => level > 0).length,
    badges: fun.badges,
    earned: recorded,
  });
  const fresh = newlyEarned(earned, recorded);
  if (Object.keys(fresh).length) await saveEarned(userId, fresh);
  const seen = row?.seen ?? [];
  const picks = { head: row?.head ?? null, neck: row?.neck ?? null, back: row?.back ?? null };
  return { earned, picks, outfit: outfitFor(earned, picks, fun.day), unseen: unseenItems(earned, seen) };
});

export type Wardrobe = Awaited<ReturnType<typeof getWardrobe>>;

/** Records pieces as earned; a piece already recorded keeps its first day. */
async function saveEarned(userId: string, earned: Earned) {
  await query(
    `insert into hop_outfits (user_id, earned) values ($1, $2)
     on conflict (user_id) do update set earned = excluded.earned || hop_outfits.earned, updated_at = now()`,
    [userId, JSON.stringify(earned)],
  );
}

export async function savePick(userId: string, slot: Slot, pick: Pick) {
  // The slot is one of three fixed column names, checked by the caller's schema.
  await query(
    `insert into hop_outfits (user_id, ${slot}) values ($1, $2)
     on conflict (user_id) do update set ${slot} = excluded.${slot}, updated_at = now()`,
    [userId, pick],
  );
}

/** Marks pieces as shown to the learner, so Home stops noting them. */
export async function saveSeen(userId: string, ids: string[]) {
  await query(
    `insert into hop_outfits (user_id, seen) values ($1, $2)
     on conflict (user_id) do update
       set seen = array(select distinct unnest(hop_outfits.seen || excluded.seen)), updated_at = now()`,
    [userId, ids],
  );
}
