import Link from 'next/link';
import type { Where } from '@/lib/recall';
import type { Variation } from '@/lib/types';
import '@/app/place.css';

/** Where a position is from: the course, the opening variation it's in, and the lesson that teaches it,
    tagged so a chapter of the course and a sideline off it never read alike. Where the lesson is the one
    the learner learned, Recall links to it (`href`) and says when (`learnedOn`): it put the card in the deck. */
export function Place({
  course,
  variation,
  where,
  href,
  learnedOn,
}: {
  course: string;
  variation: Variation | null;
  where: Where | null;
  href?: string;
  learnedOn?: string;
}) {
  return (
    <div className="place">
      <span className="place__course">{course}</span>
      {variation ? (
        <span className="place__variation">
          {variation.name} <span className="eco">{variation.eco}</span>
        </span>
      ) : null}
      {where ? (
        <span className="place__lesson">
          <span className={`chip place__tag place__tag--${where.chapter ? 'chapter' : 'sideline'}`}>
            {where.chapter ? `Chapter ${where.chapter}` : 'Sideline'}
          </span>
          {href ? (
            <Link href={href} className="place__link">
              {where.name}
            </Link>
          ) : (
            <span>{where.name}</span>
          )}
          {learnedOn ? <span className="place__when">Learned {learnedOn}</span> : null}
        </span>
      ) : null}
    </div>
  );
}
