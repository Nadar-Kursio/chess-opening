'use client';

import { useState } from 'react';
import RecallSwitch from '@/components/ui/RecallSwitch';

export interface LessonRow {
  slug: string;
  name: string;
  /** Every due move the lesson teaches, what its own round asks, in Recall or not. */
  due: number;
}

/**
 * A course's lessons out of Recall, under it in the Recall page's list. The server lists only the
 * lessons still out, so a row switched back on would vanish with its focus and its undo: it stays,
 * switched on, for the rest of the visit.
 */
export default function LessonRows({ openingId, out }: { openingId: string; out: LessonRow[] }) {
  const [shown, setShown] = useState(out);
  const [lastOut, setLastOut] = useState(out);
  if (out !== lastOut) {
    setLastOut(out);
    const fresh = new Map(out.map((r) => [r.slug, r]));
    setShown([...shown.map((r) => fresh.get(r.slug) ?? r), ...out.filter((r) => !shown.some((s) => s.slug === r.slug))]);
  }
  const outSlugs = new Set(out.map((r) => r.slug));
  return shown.map((row) => (
    <li key={row.slug} className="recall-courses__item recall-courses__item--lesson">
      <RecallSwitch openingId={openingId} lesson={row.slug} name={row.name} isInRecall={!outSlugs.has(row.slug)} due={row.due} />
    </li>
  ));
}
