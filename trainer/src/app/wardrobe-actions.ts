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

/** The learner has seen what Hop has earned: on his wardrobe page, or by hiding Home's note about it. */
export async function seeWardrobe() {
  const user = await requireUser();
  const { unseen } = await getWardrobe(user.id);
  if (!unseen.length) return;
  await saveSeen(user.id, unseen);
  revalidatePath('/');
}
