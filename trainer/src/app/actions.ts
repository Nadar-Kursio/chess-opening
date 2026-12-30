'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { getOpening, hasOpening } from '@/lib/content';
import { lineBySlug } from '@/lib/course';
import { replanToday, resizeToday } from '@/lib/daily';
import { getProgress, getSettings, learnedIn, resetOpening, saveLessonPause, saveNarration, savePause, saveSettings } from '@/lib/progress';
import { ROUND_SIZES } from '@/lib/recall';
import { requireUser } from '@/lib/session';
import { SOUND_SETS } from '@/lib/sound';
import { SPEECH_RATES, VOICES, type Voice } from '@/lib/speech';

const SettingsInput = z.object({
  sound: z.enum(SOUND_SETS),
  coordinates: z.boolean(),
  narration: z.boolean(),
  voice: z.enum(Object.keys(VOICES) as [Voice, ...Voice[]]),
  speech_rate: z.union(SPEECH_RATES.map((r) => z.literal(r))),
  recall_round: z.union(ROUND_SIZES.map((n) => z.literal(n))),
});

export async function updateSettings(input: z.input<typeof SettingsInput>) {
  const user = await requireUser();
  const settings = SettingsInput.parse(input);
  const { recall_round: before } = await getSettings(user.id);
  await saveSettings(user.id, settings);
  if (settings.recall_round !== before) await resizeToday(user.id, settings.recall_round);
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
  const settings = await getSettings(user.id);
  await saveSettings(user.id, { ...settings, recall_round });
  if (recall_round !== settings.recall_round) await resizeToday(user.id, recall_round);
  revalidatePath('/', 'layout');
}

export async function resetCourse(openingId: string) {
  const user = await requireUser();
  if (!hasOpening(openingId)) throw new Error('No such opening.');
  await resetOpening(user.id, openingId);
  await replanToday(user.id, openingId);
  revalidatePath('/', 'layout');
}

/** Takes a course out of daily Recall or puts it back. Its cards, progress and crowns are left as they are. */
export async function setCoursePaused(openingId: string, isPaused: boolean) {
  const user = await requireUser();
  const id = z.string().parse(openingId);
  if (!hasOpening(id)) throw new Error('No such opening.');
  await savePause(user.id, id, z.boolean().parse(isPaused));
  // Once the pause is saved every page must show it, even if replanning the day then fails.
  try {
    await replanToday(user.id);
  } finally {
    revalidatePath('/', 'layout');
  }
}

/**
 * Takes one learned lesson (a chapter or a sideline) out of daily Recall or puts it back; the rest of
 * the course is left as it is. Putting one back needs no check, so a switch whose lesson is gone can
 * always be cleared.
 */
export async function setLessonPaused(openingId: string, slug: string, isPaused: boolean) {
  const user = await requireUser();
  const id = z.string().parse(openingId);
  const line = z.string().parse(slug);
  const pause = z.boolean().parse(isPaused);
  if (pause && !(hasOpening(id) && lineBySlug(getOpening(id), line) && learnedIn(await getProgress(user.id, id))(id, line))) throw new Error('No such learned lesson.');
  await saveLessonPause(user.id, id, line, pause);
  try {
    await replanToday(user.id);
  } finally {
    revalidatePath('/', 'layout');
  }
}
