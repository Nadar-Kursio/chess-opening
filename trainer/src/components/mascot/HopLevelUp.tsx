'use client';

import { useRef, useState } from 'react';
import { HOP, evolutionFor, evolvedAt, evolvedLine, nextEvolutionLine } from '@/lib/mascots';
import Hop from './Hop';
import { levelCardPng, shareOrSave } from './shareCard';
import { useHopStore } from './store';

/** The level-up card's middle: Hop, revealed in new gear when the level brought an evolution, and what comes next. */
export default function HopLevelUp({ level, from, name }: { level: number; from: number; name: string }) {
  const evolved = evolvedAt(level, from);
  const now = evolutionFor(level);
  const next = nextEvolutionLine(level);
  const hop = useHopStore();
  return (
    <div className="level-up__body" data-eyebrow={`Level ${level}`} data-title={name} data-line={evolved ? evolvedLine(evolved) : next}>
      <span className="level-up__hop">
        <Hop stage={now.stage} outfit={hop?.outfit} state={evolved ? 'levelup' : 'found'} size="xl" live label={`${HOP}, ${now.name.toLowerCase()}`} />
      </span>
      <span className="toast__eyebrow">Level up</span>
      <h2 id="level-up-title">
        Level {level}: {name}
      </h2>
      {evolved ? <span className="level-up__new">{evolvedLine(evolved, true)}</span> : null}
      <p className="level-up__next">{next}</p>
      <span className="level-up__brand">chesslab.dev</span>
    </div>
  );
}

export function ShareLevel() {
  const button = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  async function share() {
    const card = button.current?.closest('.level-up__card');
    const body = card?.querySelector<HTMLElement>('.level-up__body');
    const svg = card?.querySelector<SVGSVGElement>('svg.hop');
    const title = card?.querySelector('h2');
    if (!body || !svg || !title) return;
    setBusy(true);
    try {
      const png = await levelCardPng(
        svg,
        { eyebrow: body.dataset.eyebrow!, title: body.dataset.title!, line: body.dataset.line!, brand: 'chesslab.dev' },
        { display: getComputedStyle(title).fontFamily, body: getComputedStyle(body).fontFamily },
      );
      await shareOrSave(png, `chesslab-${body.dataset.title!.toLowerCase().replace(/\s+/g, '-')}.png`, body.dataset.title!);
    } catch {
      // Nothing to undo: the card itself is still there to screenshot.
    } finally {
      setBusy(false);
    }
  }
  return (
    <button ref={button} type="button" className="btn btn--secondary" onClick={share} disabled={busy}>
      {busy ? 'Making image…' : 'Share'}
    </button>
  );
}
