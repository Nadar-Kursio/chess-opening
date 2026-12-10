'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Board, Book, Brain, Check, Swords } from '@/components/ui/icons';
import '../nav.css';

const LINKS = [
  { href: '/', label: 'Learn', Icon: Book },
  { href: '/play', label: 'Play', Icon: Swords },
  { href: '/recall', label: 'Recall', Icon: Brain },
  { href: '/games', label: 'Games', Icon: Board },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === '/' ? path === '/' || path.startsWith('/openings') : path.startsWith(href));
}

/** What is left of today's Recall round, or a tick once it is done. */
export interface RoundBadge {
  left: number;
  isDone: boolean;
}

function DueBadge({ round }: { round: RoundBadge }) {
  if (round.left) {
    return (
      <span className="nav__badge" aria-label={`${round.left} left in today’s round`}>
        {round.left > 99 ? '99+' : round.left}
      </span>
    );
  }
  return round.isDone ? (
    <span className="nav__badge nav__badge--done" aria-label="Today’s round done">
      <Check size={12} />
    </span>
  ) : null;
}

export default function NavLinks({ round }: { round: RoundBadge }) {
  const active = useActive();
  return (
    <nav className="nav" aria-label="Main">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={active(l.href) ? 'nav__link nav__link--on' : 'nav__link'} aria-current={active(l.href) ? 'page' : undefined}>
          {l.label}
          {l.href === '/recall' ? <DueBadge round={round} /> : null}
        </Link>
      ))}
    </nav>
  );
}

/** The same sections as a bar along the bottom of a phone, where the header has no room for them. */
export function TabBar({ round }: { round: RoundBadge }) {
  const active = useActive();
  return (
    <nav className="tabbar" aria-label="Main">
      {LINKS.map(({ href, label, Icon }) => (
        <Link key={href} href={href} className={active(href) ? 'tabbar__link tabbar__link--on' : 'tabbar__link'} aria-current={active(href) ? 'page' : undefined}>
          <span className="tabbar__icon">
            <Icon size={24} />
            {href === '/recall' ? <DueBadge round={round} /> : null}
          </span>
          {label}
        </Link>
      ))}
    </nav>
  );
}
