'use client';

import { useState, useTransition } from 'react';
import { setCoursePaused } from '@/app/actions';

/** The course band's pause control: a quiet link that says what pausing does before it does it, or Resume while paused. */
export default function CoursePause({ openingId, isPaused }: { openingId: string; isPaused: boolean }) {
  const [isAsking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  if (isPaused) {
    return (
      <button type="button" className="btn btn--sm course-pause__resume" disabled={pending} onClick={() => start(() => setCoursePaused(openingId, false))}>
        {pending ? 'Resuming…' : 'Resume'}
      </button>
    );
  }
  if (!isAsking) {
    return (
      <button type="button" className="link-btn course-pause__ask" onClick={() => setAsking(true)}>
        Pause daily practice
      </button>
    );
  }
  return (
    <div className="confirm course-pause__confirm">
      <span>Its moves leave your daily Recall and Home stops suggesting its lessons. Your progress and crowns stay.</span>
      <button type="button" className="btn btn--sm course-pause__resume" disabled={pending} onClick={() => start(() => setCoursePaused(openingId, true))}>
        {pending ? 'Pausing…' : 'Pause'}
      </button>
      <button type="button" className="btn btn--ghost btn--sm course-pause__cancel" disabled={pending} onClick={() => setAsking(false)}>
        Cancel
      </button>
    </div>
  );
}
