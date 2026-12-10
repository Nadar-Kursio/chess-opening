'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { hasOpening } from '@/lib/content';
import { getSettings, resetOpening, saveNarration, saveSettings } from '@/lib/progress';
import { ROUND_SIZES } from '@/lib/recall';
import { requireUser } from '@/lib/session';
import { SOUND_SETS } from '@/lib/sound';
import { SPEECH_RATES, VOICES, type Voice } from '@/lib/speech';

const SettingsInput = z.object({
  daily_goal: z.number().int().min(5).max(500),
  sound: z.enum(SOUND_SETS),
  coordinates: z.boolean(),
  narration: z.boolean(),
  voice: z.enum(Object.keys(VOICES) as [Voice, ...Voice[]]),
  speech_rate: z.union(SPEECH_RATES.map((r) => z.literal(r))),
  recall_round: z.union(ROUND_SIZES.map((n) => z.literal(n))),
});

export async function updateSettings(input: z.input<typeof SettingsInput>) {
  const user = await requireUser();
  await saveSettings(user.id, SettingsInput.parse(input));
  revalidatePath('/', 'layout');
}

export async function setNarration(on: boolean) {
  const user = await requireUser();
  await saveNarration(user.id, z.boolean().parse(on));
}

/** The round size picked on the Recall page, without the rest of the settings form. */
export async function setRecallRound(size: z.input<typeof SettingsInput>['recall_round']) {
  const user = await requireUser();
  const recall_round = SettingsInput.shape.recall_round.parse(size);
  await saveSettings(user.id, { ...(await getSettings(user.id)), recall_round });
  revalidatePath('/', 'layout');
}

export async function resetCourse(openingId: string) {
  const user = await requireUser();
  if (!hasOpening(openingId)) throw new Error('No such opening.');
  await resetOpening(user.id, openingId);
  revalidatePath('/', 'layout');
}
