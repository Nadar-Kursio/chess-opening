import { notFound, redirect } from 'next/navigation';
import { requirePageUser } from '@/lib/session';
import { checkpointHref, checkpointName } from '@/lib/units';
import PartSession, { findUnit } from '../PartSession';

export const dynamic = 'force-dynamic';

type Params = PageProps<'/openings/[id]/checkpoint/[unit]/[part]'>;

function resolve(id: string, key: string, number: string) {
  const found = findUnit(id, key);
  const part = found?.unit.parts.find((p) => String(p.number) === number);
  return found && part ? { ...found, part } : null;
}

export async function generateMetadata({ params }: Params) {
  const { id, unit, part } = await params;
  const found = resolve(id, unit, part);
  return { title: found ? `${checkpointName(found.part)} · ${found.op.name}` : 'Checkpoint' };
}

export default async function CheckpointPartPage({ params }: Params) {
  const { id, unit: key, part: number } = await params;
  const found = resolve(id, key, number);
  if (!found) notFound();
  // A checkpoint in one sitting has no parts to address.
  if (found.part.of === 1) redirect(checkpointHref(id, found.part));
  const user = await requirePageUser(`/openings/${id}/checkpoint/${key}/${number}`);
  return <PartSession {...found} userId={user.id} />;
}
