import Link from 'next/link';
import '@/app/pages.css';

export default function NotFound() {
  return (
    <main className="lost">
      <div className="lost__board" aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => (
          <span key={i} className={i === 9 ? 'lost__sq lost__sq--here' : 'lost__sq'} />
        ))}
      </div>
      <h1 className="lost__title">That square is empty</h1>
      <p className="lost__lead">There’s nothing at this address.</p>
      <Link className="btn btn--primary btn--lg" href="/">
        Back to your openings
      </Link>
    </main>
  );
}
