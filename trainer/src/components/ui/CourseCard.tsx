import Link from 'next/link';
import type { courseCard } from '@/lib/catalog';
import { coverIndex } from '@/lib/cover';
import { movedPiece } from '@/lib/today';

/**
 * A course as a cover: its colour, name and side, the piece its opening move sends out, then how
 * far the learner is and what comes next: the ring counts the course's steps, the line under it the
 * chapters learned. A course out of daily Recall says so.
 */
export default function CourseCard({ card, isInRecall }: { card: ReturnType<typeof courseCard>; isInRecall: boolean }) {
  const { summary: o, progress, chapters: chs, hero } = card;
  const next = progress.next;
  const chapter = next ? chs.find((ch) => ch.slug === next.slug)!.number : 0;
  return (
    <Link href={`/openings/${o.id}`} className="cover" data-cover={coverIndex(o.id)}>
      <span className="cover__field">
        <span className="cover__side">{o.orientation === 'white' ? 'As White' : 'As Black'}</span>
        <span className="cover__name">{o.name}</span>
        <span className={`cover__glyph glyph--${movedPiece(hero.san)}`} aria-hidden="true" />
      </span>
      <span className="cover__body">
        <Ring pct={progress.pct} />
        <span className="cover__text">
          <span className="cover__next">
            {!next
              ? 'Every chapter done'
              : progress.done
                ? next.kind === 'checkpoint'
                  ? `Next: ${next.name}${next.isTomorrow ? ', tomorrow' : ''}`
                  : `Next: chapter ${chapter}`
                : `${chs.length} ${chs.length === 1 ? 'chapter' : 'chapters'} to learn`}
          </span>
          <span className="cover__meta">
            {isInRecall ? '' : 'Out of Recall · '}
            {progress.done ? `${progress.learned} of ${chs.length} chapters learned` : o.level}
          </span>
        </span>
      </span>
    </Link>
  );
}

function Ring({ pct }: { pct: number }) {
  const c = 2 * Math.PI * 23;
  return (
    <span className="cover__ring" role="img" aria-label={`${pct}% of the course’s steps done`}>
      <svg viewBox="0 0 56 56" aria-hidden="true">
        <circle cx="28" cy="28" r="23" className="cover__ring-track" />
        {pct ? <circle cx="28" cy="28" r="23" className="cover__ring-fill" strokeDasharray={`${(pct / 100) * c} ${c}`} transform="rotate(-90 28 28)" /> : null}
      </svg>
      <span>{pct}%</span>
    </span>
  );
}
