import Link from 'next/link';
import '@/app/pages.css';

/**
 * The felt band a page opens with: one title, what the page is for, and its main action. `cover`
 * paints it in a course's colour instead, for a page about one course.
 */
export default function PageHead({
  title,
  lead,
  back,
  cover,
  narrow = false,
  actions,
  aside,
  children,
}: {
  title: React.ReactNode;
  lead?: React.ReactNode;
  back?: { href: string; label: string };
  cover?: number;
  /** Line the band up with a narrow page below it. */
  narrow?: boolean;
  actions?: React.ReactNode;
  aside?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <header className={`band${aside ? ' band--split' : ''}${narrow ? ' band--narrow' : ''}`} data-cover={cover}>
      <div className="band__inner">
        <div className="band__main">
          {back ? (
            <Link href={back.href} className="band__back">
              ← {back.label}
            </Link>
          ) : null}
          <h1 className="band__title">{title}</h1>
          {lead ? <p className="band__lead">{lead}</p> : null}
          {children}
          {actions ? <div className="band__actions">{actions}</div> : null}
        </div>
        {aside ? <div className="band__aside">{aside}</div> : null}
      </div>
    </header>
  );
}
