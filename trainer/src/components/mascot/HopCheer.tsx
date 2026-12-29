'use client';

import type { CrownLevel } from '@/lib/crowns';
import { evolutionFor, hopLine, type HopFact } from '@/lib/mascots';
import Hop from './Hop';
import { useHopStore } from './store';

/**
 * Hop taking a finished session: lifting the crown a chapter rose to, pleased after a good result,
 * calm after misses. He speaks only when one of `facts` is worth saying.
 */
export default function HopCheer({ result, facts = [], crown }: { result: 'good' | 'mixed'; facts?: HopFact[]; crown?: CrownLevel }) {
  const hop = useHopStore();
  if (!hop) return null;
  const line = hop.levelCard ? null : hopLine(facts);
  return (
    <div className="hop-say" role="status">
      <Hop stage={evolutionFor(hop.level).stage} outfit={hop.outfit} state={crown ? 'crown' : result === 'good' ? 'found' : 'idle'} crown={crown} size="md" live />
      {line ? <p className="hop-say__line">{line}</p> : null}
    </div>
  );
}
