'use client';

import { useId, useOptimistic, useTransition } from 'react';
import { setCoursePaused } from '@/app/actions';
import { recallNote } from '@/lib/inRecall';

/**
 * Whether a course's moves come back in daily Recall: the one control for it, in the Recall page's
 * list of courses and on the course band (`onCover`). It flips at once and saves behind, so there is
 * nothing to confirm: switching back is the undo.
 */
export default function RecallSwitch({
  openingId,
  name,
  isInRecall,
  due,
  onCover = false,
}: {
  openingId: string;
  name: string;
  isInRecall: boolean;
  /** The course's own due moves, counted the same in or out of Recall. */
  due: number;
  onCover?: boolean;
}) {
  const [isOn, setOn] = useOptimistic(isInRecall);
  const [, start] = useTransition();
  const noteId = useId();
  return (
    <label className={`recall-switch${onCover ? ' recall-switch--cover' : ''}${isOn ? '' : ' recall-switch--out'}`}>
      <span className="recall-switch__text">
        <b>{onCover ? 'In daily Recall' : name}</b>
        <span id={noteId} className="recall-switch__note" aria-live="polite">
          {recallNote({ isInRecall: isOn, due, onCover })}
        </span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        aria-label={onCover ? 'In daily Recall' : `${name} in daily Recall`}
        aria-describedby={noteId}
        checked={isOn}
        onChange={(e) => {
          const on = e.target.checked;
          start(async () => {
            setOn(on);
            await setCoursePaused(openingId, !on);
          });
        }}
      />
    </label>
  );
}
