'use server';

import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin/access';
import { isStatus } from '@/lib/feedback';
import { setFeedbackStatus } from '@/lib/feedbackData';

/** Marks a feedback item new, seen or done. Admins only, checked here and not just on the page
    that shows the button: an action can be posted from anywhere. */
export async function markFeedback(id: number, status: string) {
  await requireAdmin(`/admin/feedback/${id}`);
  if (!Number.isSafeInteger(id) || id < 1 || !isStatus(status)) throw new Error('No such feedback status.');
  await setFeedbackStatus(id, status);
  revalidatePath('/admin', 'layout');
}
