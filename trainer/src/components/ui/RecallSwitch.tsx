'use client';

import { useRouter } from 'next/navigation';
import { useId, useOptimistic, useState, useTransition } from 'react';
import { setCoursePaused, setLessonPaused } from '@/app/actions';
import { recallNote } from '@/lib/inRecall';

/**
 * `due` for a course is the count in its current state: in Recall, what today's round asks of it;
 * out of Recall, its due moves that nothing in Recall asks. For a lesson it is every due move it
 * teaches, what its own round asks, either way.
 */
type Placement =
  /** On the course band, where the course is the page. */
  | { onCover: true; due: number; name?: never; lesson?: never; onLesson?: never }
  /** In the Recall page's list: a course, or one of its lessons out of Recall (`lesson`, its slug). */
  | { onCover?: false; name: string; due: number; lesson?: string; onLesson?: never }
  /** On a lesson's own panel (a chapter's Memory block, a sideline's detail), where the lesson is the subject. */
  | { onLesson: { slug: string; name: string; isCourseOut: boolean }; due: number; onCover?: false; name?: never; lesson?: never };

/**
 * Whether a course's moves, or one lesson's, come back in daily Recall: the one control for it, in
 * the Recall page's list, on the course band and on a lesson's panel. It flips at once and saves
 * behind, so there is nothing to confirm: switching back is the undo.
 */
export default function RecallSwitch({ openingId, isInRecall, ...at }: { openingId: string; isInRecall: boolean } & Placement) {
  const router = useRouter();
  const [isOn, setOn] = useOptimistic(isInRecall);
  /** The state a save that threw asked for. The server may hold it anyway (it failed after saving). */
  const [failedAsk, setFailedAsk] = useState<boolean | null>(null);
  const [, start] = useTransition();
  const noteId = useId();
  const errorId = useId();
  const lesson = at.onLesson?.slug ?? at.lesson;
  const isOwnPanel = !!at.onCover || !!at.onLesson;
  const label = at.onCover ? 'In daily Recall' : `${at.onLesson?.name ?? at.name} in daily Recall`;
  return (
    <label className={`recall-switch${at.onCover ? ' recall-switch--cover' : ''}${isOn ? '' : ' recall-switch--out'}`}>
      <span className="recall-switch__text">
        <b>{isOwnPanel ? 'In daily Recall' : at.name}</b>
        <span id={noteId} className="recall-switch__note">
          {recallNote({
            isInRecall: isOn,
            due: isOn === isInRecall ? at.due : null,
            onCover: !!at.onCover,
            onLesson: !!at.onLesson,
            isCourseOut: at.onLesson?.isCourseOut,
          })}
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
              await (lesson ? setLessonPaused(openingId, lesson, !on) : setCoursePaused(openingId, !on));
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
