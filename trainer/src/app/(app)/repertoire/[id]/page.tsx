import Link from 'next/link';
import { notFound } from 'next/navigation';
import PageHead from '@/components/ui/PageHead';
import { getOpening, hasOpening } from '@/lib/content';
import { coverIndex } from '@/lib/cover';
import { sidesTaught } from '@/lib/course';
import { requirePageUser } from '@/lib/session';
import type { Colour } from '@/lib/types';
import Explorer from './Explorer';
import '../../../repertoire.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: PageProps<'/repertoire/[id]'>) {
  const { id } = await params;
  return { title: hasOpening(id) ? `${getOpening(id).name} repertoire` : 'Repertoire' };
}

export default async function RepertoirePage({ params, searchParams }: PageProps<'/repertoire/[id]'>) {
  const { id } = await params;
  if (!hasOpening(id)) notFound();
  const { side: sideParam, at } = await searchParams;
  await requirePageUser(`/repertoire/${id}`);
  const op = getOpening(id);
  const sides = sidesTaught(op);
  const side: Colour = sides.includes(sideParam as Colour) ? (sideParam as Colour) : sides.includes(op.orientation) ? op.orientation : sides[0];

  return (
    <main className="pg">
      <PageHead
        title={op.name}
        lead={`Every move the course teaches you as ${side === 'white' ? 'White' : 'Black'}, with how well you remember each one.`}
        back={{ href: '/repertoire', label: 'All repertoires' }}
        cover={coverIndex(id)}
      >
        {sides.length > 1 ? (
          <nav className="rep-sides" aria-label="Which side">
            {sides.map((s) => (
              <Link key={s} href={`/repertoire/${id}?side=${s}`} className="rep-sides__link" aria-current={s === side ? 'page' : undefined}>
                <img src={`/pieces/${s === 'white' ? 'w' : 'b'}P.svg`} alt="" />
                {s === 'white' ? 'As White' : 'As Black'}
              </Link>
            ))}
          </nav>
        ) : null}
      </PageHead>
      <div className="page rep-page">
        <Explorer key={side} src={`/api/repertoire/${id}?side=${side}${typeof at === 'string' && at ? `&at=${encodeURIComponent(at)}` : ''}`} />
      </div>
    </main>
  );
}
