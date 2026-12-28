'use client';

import { useOptimistic, useTransition } from 'react';
import { setCoursePaused } from '@/app/actions';

/** One course's switch in the list of courses in the daily round: on is in, off is paused. */
export default function PauseSwitch({ openingId, name, isPaused }: { openingId: string; name: string; isPaused: boolean }) {
  const [isOn, setOn] = useOptimistic(!isPaused);
  const [pending, start] = useTransition();
  return (
    <input
      type="checkbox"
      role="switch"
      className="switch"
      aria-label={`${name} in your daily round`}
      checked={isOn}
      disabled={pending}
      onChange={(e) => {
        const on = e.target.checked;
        start(async () => {
          setOn(on);
          await setCoursePaused(openingId, !on);
        });
      }}
    />
  );
}
