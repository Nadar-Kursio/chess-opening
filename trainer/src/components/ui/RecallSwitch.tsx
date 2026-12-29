'use client';

import { useRouter } from 'next/navigation';
import { useId, useOptimistic, useState, useTransition } from 'react';
import { setCoursePaused } from '@/app/actions';
import { recallNote } from '@/lib/inRecall';

/**
 * `due` is the course's count in its current state: in Recall, what today's round asks of it; out of
 * Recall, its due moves that no course in Recall asks.
 */
type Placement =
  /** On the course band, where the course is the page. */
  | { onCover: true; due: number; name?: never }
  /** In the Recall page's list. */
  | { onCover?: false; name: string; due: number };

/**
 * Whether a course's moves come back in daily Recall: the one control for it, in the Recall page's
 * list of courses and on the course band. It flips at once and saves behind, so there is nothing to
 * confirm: switching back is the undo.
 */
export default function RecallSwitch({ openingId, isInRecall, ...at }: { openingId: string; isInRecall: boolean } & Placement) {
  const router = useRouter();
  const [isOn, setOn] = useOptimistic(isInRecall);
  /** The state a save that threw asked for. The server may hold it anyway (it failed after saving). */
  const [failedAsk, setFailedAsk] = useState<boolean | null>(null);
  const [, start] = useTransition();
  const noteId = useId();
  const errorId = useId();
  const label = at.onCover ? 'In daily Recall' : `${at.name} in daily Recall`;
  return (
    <label className={`recall-switch${at.onCover ? ' recall-switch--cover' : ''}${isOn ? '' : ' recall-switch--out'}`}>
      <span className="recall-switch__text">
        <b>{at.onCover ? 'In daily Recall' : at.name}</b>
        <span id={noteId} className="recall-switch__note">
          {recallNote({ isInRecall: isOn, due: isOn === isInRecall ? at.due : null, onCover: !!at.onCover })}
        </span>
        <span id={errorId} className="recall-switch__error" role="status">
          {failedAsk !== null && failedAsk !== isInRecall ? 'Couldn’t save. Try again.' : null}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        aria-label={label}
        aria-describedby={`${noteId} ${errorId}`}
        checked={isOn}
        onChange={(e) => {
          const on = e.target.checked;
          setFailedAsk(null);
          start(async () => {
            setOn(on);
            try {
              await setCoursePaused(openingId, !on);
            } catch {
              setFailedAsk(on);
              router.refresh();
            }
          });
        }}
      />
    </label>
  );
}
