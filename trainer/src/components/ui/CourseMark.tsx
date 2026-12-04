import { courseCard } from '@/lib/catalog';
import { getCatalog } from '@/lib/content';
import { coverIndex } from '@/lib/cover';
import { movedPiece } from '@/lib/today';
import '@/app/pages.css';

/** The piece a course's cover shows: the one its named position's move sends out, as on Home. */
export function coverGlyph(id: string) {
  const o = getCatalog().openings.find((x) => x.id === id);
  return o ? movedPiece(courseCard(o, undefined).hero.san) : 'P';
}

/** A course's cover colour and piece as a small square, for a course named in a list. */
export default function CourseMark({ id, size = 'sm' }: { id: string; size?: 'sm' | 'md' }) {
  return (
    <span className={`mark mark--${size}`} data-cover={coverIndex(id)} aria-hidden="true">
      <span className={`mark__glyph glyph--${coverGlyph(id)}`} />
    </span>
  );
}
