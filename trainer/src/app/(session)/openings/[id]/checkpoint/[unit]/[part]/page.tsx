import { notFound, redirect } from 'next/navigation';
import { requirePageUser } from '@/lib/session';
import { checkpointHref, checkpointName, isInParts, partByKey, partKey } from '@/lib/units';
import PartSession from '../PartSession';
import { findUnit } from '../resolve';

export const dynamic = 'force-dynamic';

type Params = PageProps<'/openings/[id]/checkpoint/[unit]/[part]'>;

function resolve(id: string, key: string, number: string) {
  const found = findUnit(id, key);
  const part = found && partByKey(found.path, partKey(key, number));
  return found && part ? { ...found, part } : null;
}

export async function generateMetadata({ params }: Params) {
  const { id, unit, part } = await params;
  const found = resolve(id, unit, part);
  return { title: found ? `${checkpointName(found.part)} · ${found.op.name}` : 'Checkpoint' };
}

export default async function CheckpointPartPage({ params }: Params) {
  const { id, unit: key, part: number } = await params;
  const unit = findUnit(id, key)?.unit;
  // A checkpoint in one sitting has no parts to address: its first is the unit itself.
  if (unit && !isInParts(unit) && number === '1') redirect(checkpointHref(id, unit));
  const found = resolve(id, key, number);
  if (!found) notFound();
  const user = await requirePageUser(checkpointHref(id, found.part));
  return <PartSession {...found} userId={user.id} />;
}
