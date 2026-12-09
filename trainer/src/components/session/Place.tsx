import type { Where } from '@/lib/recall';
import type { Variation } from '@/lib/types';
import '@/app/place.css';

/** Where a position is from: the course, the opening variation it's in, and the lesson that teaches it,
    tagged so a chapter of the course and a sideline off it never read alike. */
export function Place({ course, variation, where }: { course: string; variation: Variation | null; where: Where | null }) {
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
          <span>{where.name}</span>
        </span>
      ) : null}
    </div>
  );
}
