import Link from 'next/link';
import type { courseCard } from '@/lib/catalog';
import { coverIndex } from '@/lib/cover';
import { STEP_INFO } from '@/lib/course';
import { movedPiece } from '@/lib/today';

// A rare sideline adds a fraction of a percent, and studying it should still move the number.
const percent = (n: number) => (n > 0 && n < 0.1 ? 'under 0.1' : n.toFixed(n < 10 ? 1 : 0));

/**
 * A course as a cover: its colour, name and side, the piece its opening move sends out, then how
 * far the learner is and what comes next. `club` is the sideline data's coverage where the course
 * ships it: the club replies in the opponent's first five moves the learner has studied, of those
 * the course teaches.
 */
export default function CourseCard({
  card,
  club,
}: {
  card: ReturnType<typeof courseCard>;
  club?: { studied: number; available: number } | null;
}) {
  const { summary: o, progress, chapters: chs, hero } = card;
  const next = progress.next;
  const chapter = next ? chs.findIndex((ch) => ch.slug === next.slug) + 1 : 0;
  return (
    <Link href={`/openings/${o.id}`} className="cover" data-cover={coverIndex(o.id)}>
      <span className="cover__field">
        <span className="cover__side">{o.orientation === 'white' ? 'As White' : 'As Black'}</span>
        <span className="cover__name">{o.name}</span>
        <span className={`cover__glyph cover__glyph--${movedPiece(hero.san)}`} aria-hidden="true" />
      </span>
      <span className="cover__body">
        <Ring pct={progress.pct} />
        <span className="cover__text">
          <span className="cover__next">
            {!next
              ? 'Every chapter done'
              : progress.done
                ? `Next: ${STEP_INFO[next.step].label.toLowerCase()} chapter ${chapter}`
                : `${chs.length} ${chs.length === 1 ? 'chapter' : 'chapters'} to learn`}
          </span>
          {club ? (
            <span className="cover__club">
              <span className="cover__bar" aria-hidden="true">
                <span style={{ width: `${club.studied}%` }} />
                <span style={{ width: `${Math.max(0, club.available - club.studied)}%` }} />
              </span>
              <span className="cover__meta">
                Club replies you’ve studied, first five moves: {percent(club.studied)}% of {percent(club.available)}%
              </span>
            </span>
          ) : (
            <span className="cover__meta">
              {progress.done ? `${progress.chaptersDone} of ${chs.length} chapters done` : o.level}
            </span>
          )}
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
