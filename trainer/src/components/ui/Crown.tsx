import type { CrownLevel } from '@/lib/crowns';

/* A chapter's crown: three points, bronze, silver or gold, with as many jewels lit as the level (the
   middle one for bronze, the outer two for silver, all three for gold), so the level reads without
   the colour. Not yet crowned is a dashed outline. Colours are classes in crowns.css. */

const JEWELS: { x: number; y: number; lit: CrownLevel[] }[] = [
  { x: 4, y: 8.5, lit: [2, 3] },
  { x: 16, y: 4, lit: [1, 3] },
  { x: 28, y: 8.5, lit: [2, 3] },
];

export default function Crown({ level, size = 'md', label }: { level: CrownLevel; size?: 'sm' | 'md' | 'lg'; label?: string }) {
  return (
    <svg
      viewBox="0 0 32 26"
      className={`crown crown--${size} crown--l${level}`}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <path className="crown__body" d="M6.5 19.5L4 8.5l7 5.5L16 4l5 10 7-5.5-2.5 11z" />
      <rect className="crown__band" x="5.5" y="19.5" width="21" height="4.5" rx="1.5" />
      {level === 3 ? <path className="crown__shine" d="M9 22h14" /> : null}
      {JEWELS.map((j) => (
        <circle key={j.x} cx={j.x} cy={j.y} r="2.6" className={`crown__jewel${j.lit.includes(level) ? ' crown__jewel--on' : ''}`} />
      ))}
    </svg>
  );
}
