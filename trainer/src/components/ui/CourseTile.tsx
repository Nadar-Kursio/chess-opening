import Link from 'next/link';
import { coverIndex } from '@/lib/cover';
import { coverGlyph } from './CourseMark';
import '@/app/pages.css';

/** A course as a small clickable cover: its colour, side and name over what this page offers in it. */
export default function CourseTile({
  id,
  href,
  name,
  side,
  action,
  children,
}: {
  id: string;
  href: string;
  name: string;
  side: string;
  action: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Link href={href} className="tile" data-cover={coverIndex(id)}>
      <span className="tile__field">
        <span className="tile__side">{side}</span>
        <span className="tile__name">{name}</span>
        <span className={`tile__glyph glyph--${coverGlyph(id)}`} aria-hidden="true" />
      </span>
      <span className="tile__body">
        <span className="tile__meta">{children}</span>
        <span className="tile__go">{action}</span>
      </span>
    </Link>
  );
}
