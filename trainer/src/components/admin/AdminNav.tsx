'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

const SECTIONS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/users', label: 'Users' },
  { href: '/admin/courses', label: 'Courses' },
  { href: '/admin/feedback', label: 'Feedback' },
];

/** The admin sections, keeping the QA-accounts choice from page to page. */
export default function AdminNav() {
  const path = usePathname();
  const withQa = useSearchParams().get('qa') === '1';
  const isOn = (href: string) => (href === '/admin' ? path === href : path.startsWith(href));
  return (
    <nav className="admin-nav" aria-label="Admin">
      {SECTIONS.map((s) => (
        <Link key={s.href} href={withQa ? `${s.href}?qa=1` : s.href} className="admin-nav__link" aria-current={isOn(s.href) ? 'page' : undefined}>
          {s.label}
        </Link>
      ))}
    </nav>
  );
}
