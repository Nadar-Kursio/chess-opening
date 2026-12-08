'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Crown from '@/components/ui/Crown';
import { LEVELS, type CrownLevel } from '@/lib/crowns';

/* A crown you can tap: it opens "How crowns work", the three levels with the gap each asks for, where
   this chapter (or course) stands on them and when to come back. */

export interface CrownAbout {
  /** Whose crown: a chapter's name, or the course's. */
  subject: string;
  /** Said beside each level, 0 being not yet crowned: "This chapter", or how many chapters. */
  marks: Partial<Record<CrownLevel, string>>;
  /** Where it stands and when to come back. */
  lines: string[];
}

export default function CrownHelp({
  about,
  label,
  className,
  children,
}: {
  about: CrownAbout;
  /** The button's accessible name: the level, then what tapping does. */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={button} type="button" className={`crown-btn${className ? ` ${className}` : ''}`} aria-label={label} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {children}
      </button>
      {open ? (
        <CrownSheet
          about={about}
          onClose={() => {
            setOpen(false);
            button.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </>
  );
}

function CrownSheet({ about, onClose }: { about: CrownAbout; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const title = useId();
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    // The sheet can be taller than a phone: start at its title, not scrolled down to its one button.
    heading.current!.focus();
    return () => el.close();
  }, []);
  const notYet = about.marks[0];
  return (
    <dialog
      ref={dialog}
      className="crown-sheet"
      aria-labelledby={title}
      onClose={onClose}
      // A tap on the shade around the sheet closes it; the dialog itself is the shade.
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current!.close();
      }}
    >
      <div className="crown-sheet__card">
        <h2 ref={heading} id={title} className="crown-sheet__title" tabIndex={-1}>
          How crowns work
        </h2>
        <p className="crown-sheet__lead">
          The steps finish a chapter in one go. The crown is memory: it grows as you find the moves again on later days, and the
          longer the gap, the higher the crown.
        </p>
        <ol className="crown-ladder">
          {LEVELS.map((l, i) => {
            const level = (i + 1) as CrownLevel;
            const mark = about.marks[level];
            return (
              <li key={l.name} className={`crown-ladder__rung${mark ? ' crown-ladder__rung--here' : ''}`}>
                <Crown level={level} size="md" />
                <span className="crown-ladder__text">
                  <b>{l.name}</b>
                  <span>Every move found again {l.gap} or more after you last played it.</span>
                </span>
                {mark ? <span className="crown-ladder__mark">{mark}</span> : null}
              </li>
            );
          })}
        </ol>
        <div className="crown-sheet__here">
          <h3>{about.subject}</h3>
          {notYet ? <p>{notYet}</p> : null}
          {about.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
        <ul className="crown-sheet__rules">
          <li>Found means the right move on the first try. A slow find counts.</li>
          <li>A miss sends that move back to the start. The chapter wears its weakest move&apos;s crown.</li>
          <li>Recall brings each move back when it&apos;s due. Coming back late costs nothing: the moves wait for you.</li>
        </ul>
        <form method="dialog">
          <button className="btn btn--primary btn--block">
            Got it
          </button>
        </form>
      </div>
    </dialog>
  );
}
