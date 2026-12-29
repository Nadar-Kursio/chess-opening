'use client';

import { useId, useOptimistic, useState, useTransition } from 'react';
import { setCoursePaused } from '@/app/actions';
import { recallNote } from '@/lib/inRecall';

type Placement =
  /** On the course band, where the course is the page. */
  | { onCover: true; due?: never; name?: never }
  /**
   * In the Recall page's list. `due` is the course's count in its current state: in Recall, what
   * today's round asks of it; out of Recall, its due moves that no course in Recall asks.
   */
  | { onCover?: false; name: string; due: number };

/**
 * Whether a course's moves come back in daily Recall: the one control for it, in the Recall page's
 * list of courses and on the course band. It flips at once and saves behind, so there is nothing to
 * confirm: switching back is the undo.
 */
export default function RecallSwitch({ openingId, isInRecall, ...at }: { openingId: string; isInRecall: boolean } & Placement) {
  const [isOn, setOn] = useOptimistic(isInRecall);
  const [hasFailed, setFailed] = useState(false);
  const [, start] = useTransition();
  const noteId = useId();
  const label = at.onCover ? 'In daily Recall' : `${at.name} in daily Recall`;
  return (
    <label className={`recall-switch${at.onCover ? ' recall-switch--cover' : ''}${isOn ? '' : ' recall-switch--out'}`}>
      <span className="recall-switch__text">
        <b>{at.onCover ? 'In daily Recall' : at.name}</b>
        <span id={noteId} className="recall-switch__note">
          {recallNote({ isInRecall: isOn, due: at.onCover || isOn !== isInRecall ? null : at.due, onCover: !!at.onCover })}
        </span>
        {hasFailed ? (
          <span className="recall-switch__error" role="status">
            Couldn’t save. Try again.
          </span>
        ) : null}
      </span>
      <input
        type="checkbox"
        role="switch"
        className="switch"
        aria-label={label}
        aria-describedby={noteId}
        checked={isOn}
        onChange={(e) => {
          const on = e.target.checked;
          setFailed(false);
          start(async () => {
            setOn(on);
            try {
              await setCoursePaused(openingId, !on);
            } catch {
              setFailed(true);
            }
          });
        }}
      />
    </label>
  );
}
