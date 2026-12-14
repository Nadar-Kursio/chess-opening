'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Speech } from '@/components/ui/icons';
import { FEEDBACK_KINDS, KIND_IDS, MESSAGE_MAX, type FeedbackKind } from '@/lib/feedback';
import { capturePage } from './capture';
import '@/app/feedback.css';

/* The Feedback button and its dialog. The button sits in the header of every signed-in page and in
   a session's top bar, beside the board's own controls, so it never covers the board. What is
   being written survives closing the dialog until it is sent. */

interface Draft {
  kind: FeedbackKind;
  message: string;
}

const EMPTY: Draft = { kind: 'bug', message: '' };

export default function Feedback({ place }: { place: 'header' | 'session' }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={button}
        type="button"
        className={place === 'header' ? 'feedback-btn' : 'icon-btn'}
        aria-haspopup="dialog"
        aria-label="Send feedback"
        title="Send feedback"
        onClick={() => setOpen(true)}
      >
        <Speech size={place === 'header' ? 20 : 22} />
        {place === 'header' ? <span className="feedback-btn__label">Feedback</span> : null}
      </button>
      {open ? (
        <FeedbackSheet
          draft={draft}
          onDraft={setDraft}
          onClose={() => {
            setOpen(false);
            button.current?.focus({ preventScroll: true });
          }}
        />
      ) : null}
    </>
  );
}

/** What the page knew when the learner wrote: the server adds the browser, the build and who sent it. */
function pageContext(): Record<string, string | number | undefined> {
  const board = document.querySelector<HTMLElement>('.board[data-fen]');
  return {
    path: (location.pathname + location.search).slice(0, 1000),
    url: location.href.slice(0, 2000),
    title: document.title.slice(0, 200),
    board: board?.dataset.fen,
    toMove: board?.closest<HTMLElement>('[data-to-move]')?.dataset.toMove,
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.round(window.devicePixelRatio * 100) / 100,
    scheme: document.documentElement.dataset.theme,
  };
}

interface Shot {
  blob: Blob;
  url: string;
}

function FeedbackSheet({ draft, onDraft, onClose }: { draft: Draft; onDraft: (d: Draft) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const after = useRef<HTMLButtonElement>(null);
  const title = useId();
  const [shot, setShot] = useState<Shot | null>(null);
  const [state, setState] = useState<'writing' | 'capturing' | 'sending' | 'sent'>('writing');
  const [error, setError] = useState<string | null>(null);
  const [hasBoard] = useState(() => !!document.querySelector('.board[data-fen]'));

  // No cleanup: closing here would fire `close`, and StrictMode's rehearsal unmount would shut the
  // sheet as it opens. Taking the dialog out of the page on unmount ends the modal by itself.
  useEffect(() => {
    const el = dialog.current!;
    if (!el.open) el.showModal();
    heading.current!.focus();
  }, []);
  // A session's keys (Enter for its main button, F to flip, the arrows) listen on the window: what
  // is typed here must not reach them.
  useEffect(() => {
    const stop = (e: KeyboardEvent) => e.stopPropagation();
    window.addEventListener('keydown', stop, true);
    return () => window.removeEventListener('keydown', stop, true);
  }, []);
  useEffect(() => () => (shot ? URL.revokeObjectURL(shot.url) : undefined), [shot]);

  async function capture() {
    const el = dialog.current!;
    setError(null);
    setState('capturing');
    el.classList.add('feedback-sheet--away');
    // Two frames, so the page is painted without the dialog before it is copied.
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    try {
      const blob = await capturePage(el);
      setShot({ blob, url: URL.createObjectURL(blob) });
    } catch {
      setError('The screenshot did not work. You can still send your message without it.');
    } finally {
      el.classList.remove('feedback-sheet--away');
      setState('writing');
      requestAnimationFrame(() => after.current?.focus());
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.message.trim()) {
      setError('Write a few words first.');
      return;
    }
    setError(null);
    setState('sending');
    const body = new FormData();
    body.set('kind', draft.kind);
    body.set('message', draft.message);
    for (const [key, value] of Object.entries(pageContext())) {
      if (value !== undefined && value !== '') body.set(key, String(value));
    }
    if (shot) body.set('screenshot', shot.blob, shot.blob.type === 'image/webp' ? 'screenshot.webp' : 'screenshot.jpg');
    try {
      const res = await fetch('/api/feedback', { method: 'POST', body });
      if (!res.ok) {
        const { error: why } = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(why ?? 'That did not send. Try again in a moment.');
      }
      onDraft(EMPTY);
      setShot(null);
      setState('sent');
    } catch (err) {
      setError(err instanceof TypeError ? 'That did not send. Check your connection and try again.' : (err as Error).message);
      setState('writing');
    }
  }

  const busy = state === 'capturing' || state === 'sending';
  const left = MESSAGE_MAX - draft.message.length;
  return (
    <dialog
      ref={dialog}
      className="feedback-sheet"
      aria-labelledby={title}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) dialog.current!.close();
      }}
    >
      {state === 'sent' ? (
        <div className="feedback-card feedback-card--sent">
          <h2 ref={heading} id={title} className="feedback-card__title" tabIndex={-1}>
            Thanks, we have it
          </h2>
          <p className="feedback-card__lead">We read every message, and this one helps us fix what matters first.</p>
          <div className="feedback-card__actions">
            <button type="button" className="btn btn--primary" onClick={() => dialog.current!.close()} autoFocus>
              Back to ChessLab
            </button>
          </div>
        </div>
      ) : (
        <form className="feedback-card" onSubmit={send} aria-busy={busy}>
          <h2 ref={heading} id={title} className="feedback-card__title" tabIndex={-1}>
            Send feedback
          </h2>
          <fieldset className="feedback-kinds">
            <legend>What is it about?</legend>
            {KIND_IDS.map((k) => (
              <label key={k} className="feedback-kind">
                <input type="radio" name="kind" value={k} checked={draft.kind === k} onChange={() => onDraft({ ...draft, kind: k })} />
                <span>{FEEDBACK_KINDS[k]}</span>
              </label>
            ))}
          </fieldset>
          <label className="field feedback-field">
            <span>Your message</span>
            <textarea
              name="message"
              rows={5}
              maxLength={MESSAGE_MAX}
              required
              value={draft.message}
              onChange={(e) => onDraft({ ...draft, message: e.target.value })}
              placeholder={draft.kind === 'bug' ? 'What happened, and what did you expect?' : draft.kind === 'content' ? 'Which move or note, and what looks wrong?' : 'Tell us what you think.'}
            />
            {left < 200 ? <small className="feedback-field__left">{left} characters left</small> : null}
          </label>

          <div className="feedback-shot-row">
            {shot ? (
              <>
                <img className="feedback-thumb" src={shot.url} alt="The screenshot that will be sent" />
                <button ref={after} type="button" className="btn btn--sm" onClick={() => setShot(null)} disabled={busy}>
                  Remove screenshot
                </button>
              </>
            ) : (
              <button ref={after} type="button" className="btn btn--secondary btn--sm" onClick={capture} disabled={busy}>
                {state === 'capturing' ? 'Capturing…' : 'Capture screenshot'}
              </button>
            )}
          </div>
          <p className="feedback-card__note">
            We also send the page you are on{hasBoard ? ', the position on the board' : ''}, your screen size and your browser, so we can see what you saw.
          </p>

          {error ? (
            <p className="form__error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="feedback-card__actions">
            <button type="button" className="btn" onClick={() => dialog.current!.close()} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn btn--primary" disabled={busy}>
              {state === 'sending' ? 'Sending…' : 'Send'}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
