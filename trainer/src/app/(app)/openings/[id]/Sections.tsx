'use client';

import { useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';

/* The course page's sections live in the URL (?tab=), so back, refresh and a shared link all land
   on the same one. Switching only rewrites the address: every section is already on the page. */

export interface SectionTab {
  id: string;
  label: string;
  count?: number;
}

// Older links point at the anchors the sections had when they were one long page.
const ANCHORS: [RegExp, string][] = [
  [/^#sidelines$/, 'leave'],
  [/^#traps?(-|$)/, 'traps'],
];

/** Opens another section of the page, and one place in it when there's a hash. */
export function SectionLink({ tab, hash, className, children }: { tab: string; hash?: string; className?: string; children: React.ReactNode }) {
  const href = `?tab=${tab}${hash ? `#${hash}` : ''}`;
  return (
    <a href={href} className={className} onClick={(e) => go(e, href)}>
      {children}
    </a>
  );
}

function go(e: React.MouseEvent, href: string) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return false;
  e.preventDefault();
  window.history.pushState(null, '', href);
  return true;
}

function useSection(tabs: SectionTab[]) {
  const asked = useSearchParams().get('tab');
  return tabs.some((t) => t.id === asked) ? asked! : tabs[0].id;
}

export function SectionNav({ tabs }: { tabs: SectionTab[] }) {
  const current = useSection(tabs);
  const nav = useRef<HTMLElement>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('tab')) return;
    const hash = window.location.hash;
    const id = ANCHORS.find(([re]) => re.test(hash))?.[1];
    if (!id || !tabs.some((t) => t.id === id)) return;
    // After the commit: the router hears about history changes only once its own effects have run.
    const later = setTimeout(() => window.history.replaceState(null, '', `?tab=${id}${hash}`));
    return () => clearTimeout(later);
  }, [tabs]);

  useEffect(() => {
    const strip = nav.current;
    if (!strip) return;
    const mark = () => {
      const start = strip.scrollLeft > 1;
      const end = strip.scrollLeft + strip.clientWidth < strip.scrollWidth - 1;
      const more = start && end ? 'both' : start ? 'start' : end ? 'end' : null;
      if (more) strip.dataset.more = more;
      else delete strip.dataset.more;
    };
    mark();
    strip.addEventListener('scroll', mark, { passive: true });
    window.addEventListener('resize', mark);
    return () => {
      strip.removeEventListener('scroll', mark);
      window.removeEventListener('resize', mark);
    };
  }, []);

  useEffect(() => {
    // On a phone the strip scrolls sideways: keep the open section in it, without moving the page.
    const strip = nav.current;
    const tab = strip?.querySelector<HTMLElement>('[aria-current]');
    if (strip && tab) strip.scrollTo({ left: tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2 });
  }, [current]);

  return (
    <nav className="course-nav" aria-label="Course sections" ref={nav}>
      {tabs.map((t) => (
        <a
          key={t.id}
          href={`?tab=${t.id}`}
          className="course-nav__tab"
          aria-current={t.id === current ? 'page' : undefined}
          onClick={(e) => go(e, `?tab=${t.id}`)}
        >
          {t.label}
          {t.count ? <span className="course-nav__count">{t.count}</span> : null}
        </a>
      ))}
    </nav>
  );
}

export function SectionPanels({ tabs, panels }: { tabs: SectionTab[]; panels: Record<string, React.ReactNode> }) {
  const current = useSection(tabs);
  const opened = useRef(false);

  // A link to one trap (#trap-<id>) opens the Traps section, then shows that trap. Opening a section
  // from further down the page brings its top into view.
  useEffect(() => {
    const hash = window.location.hash;
    const target = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
    const nav = document.querySelector('.course-nav');
    if (target) target.scrollIntoView({ block: 'center' });
    else if (opened.current && nav && nav.getBoundingClientRect().top < 0) nav.scrollIntoView({ block: 'start' });
    opened.current = true;
  }, [current]);

  return tabs.map((t) => (
    <div key={t.id} className="course-panel" hidden={t.id !== current}>
      {panels[t.id]}
    </div>
  ));
}
