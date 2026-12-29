'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireUser } from '@/lib/session';
import { ITEMS, itemById } from '@/lib/wardrobe';
import { getWardrobe, savePick, saveSeen } from '@/lib/wardrobeData';

const PickInput = z.object({
  slot: z.enum(['head', 'neck', 'back']),
  item: z.enum(['none', ...ITEMS.map((i) => i.id)]),
});

/** Puts a piece on Hop, or takes the slot off ('none'). */
export async function wearItem(form: FormData) {
  const user = await requireUser();
  const { slot, item } = PickInput.parse({ slot: form.get('slot'), item: form.get('item') });
  if (item !== 'none') {
    const { earned } = await getWardrobe(user.id);
    if (!earned[item] || itemById(item)?.slot !== slot) throw new Error('Hop has not earned that yet.');
  }
  await savePick(user.id, slot, item);
  revalidatePath('/', 'layout');
}

async function markSeen() {
  const user = await requireUser();
  const { earned, seen, today } = await getWardrobe(user.id);
  const fresh = Object.fromEntries(Object.keys(earned).filter((id) => !(id in seen)).map((id) => [id, today]));
  if (Object.keys(fresh).length) await saveSeen(user.id, fresh);
}

/** Opening the wardrobe is seeing what's new in it. The page keeps its New marks until the next visit. */
export async function seeWardrobe() {
  await markSeen();
}

/** Home's note about new pieces, hidden without opening the wardrobe. */
export async function hideWardrobeNews() {
  await markSeen();
  revalidatePath('/');
}
