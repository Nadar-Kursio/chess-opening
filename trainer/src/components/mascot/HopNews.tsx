import Link from 'next/link';
import { seeWardrobe } from '@/app/wardrobe-actions';
import { HOP, evolutionFor } from '@/lib/mascots';
import { itemById, newItemsLine } from '@/lib/wardrobe';
import type { Wardrobe } from '@/lib/wardrobeData';
import Hop from './Hop';

/** Home's note that Hop has earned something new, until the learner opens his wardrobe or hides it. With one piece he wears it here. */
export default function HopNews({ wardrobe, level }: { wardrobe: Wardrobe; level: number }) {
  const line = newItemsLine(wardrobe.unseen);
  if (!line) return null;
  const only = wardrobe.unseen.length === 1 ? itemById(wardrobe.unseen[0]) : null;
  const outfit = only ? { ...wardrobe.outfit, [only.slot]: only.id } : wardrobe.outfit;
  return (
    <aside className="hop-news" aria-label={`New for ${HOP}`}>
      <Hop stage={evolutionFor(level).stage} outfit={outfit} state="ready" size="sm" />
      <p className="hop-news__line">
        <b>{line}</b>
        <Link href="/mascot#wardrobe" className="hop-news__go">
          {only ? 'Try it on' : 'Open his wardrobe'}
        </Link>
      </p>
      <form action={seeWardrobe}>
        <button type="submit" className="hop-news__hide">
          Hide<span className="sr-only"> this note</span>
        </button>
      </form>
    </aside>
  );
}
