'use client';

import { useEffect, useState } from 'react';
import { mascotById, stageFor, type MascotId } from '@/lib/mascots';
import Mascot from './Mascot';
import MascotPicker, { useChoose } from './MascotPicker';
import { askLater, askedLater, useMascot } from './store';

/**
 * Home's invitation to pick a companion, in the page rather than over it, until the learner picks
 * one or says not now; the profile keeps the choice after that.
 */
export default function MascotWelcome({ level }: { level: number }) {
  const live = useMascot();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<MascotId | null>(null);
  const [chosen, setChosen] = useState<MascotId | null>(null);
  const { choose, saving, note } = useChoose();

  useEffect(() => {
    if (!askedLater()) setOpen(true);
  }, []);

  if (chosen) {
    const m = mascotById(chosen)!;
    return (
      <section className="companion companion--chosen" aria-live="polite">
        <Mascot id={chosen} stage={stageFor(level)} size="md" face="happy" motion="hop" />
        <p>
          <b>{m.name} is with you now.</b> They cheer you on after each session and dress up as you climb the ranks.
          {note ? <span className="companion__note"> {note}</span> : null}
        </p>
      </section>
    );
  }
  if (!open || live?.id) return null;
  const name = mascotById(picked)?.name;
  return (
    <section className="companion" aria-labelledby="companion-title">
      <div className="companion__head">
        <div>
          <h2 id="companion-title" className="home__title">
            Pick a companion
          </h2>
          <p className="home__note">They cheer you on after each session and dress up as you climb the ranks. Switch any time from your profile.</p>
        </div>
        <div className="companion__actions">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => {
              askLater();
              setOpen(false);
            }}
          >
            Not now
          </button>
          <button
            type="button"
            className="btn btn--primary"
            disabled={!picked || saving}
            onClick={async () => {
              if (!picked) return;
              await choose(picked);
              setChosen(picked);
            }}
          >
            {name ? `Go with ${name}` : 'Choose one'}
          </button>
        </div>
      </div>
      <MascotPicker value={picked} onChange={setPicked} stage={stageFor(level)} />
    </section>
  );
}
