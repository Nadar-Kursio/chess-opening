import { notFound, redirect } from 'next/navigation';
import { getProgress } from '@/lib/progress';
import { requirePageUser } from '@/lib/session';
import { checkpointHref, partToOpen, unitName } from '@/lib/units';
import PartSession, { findUnit } from './PartSession';

export const dynamic = 'force-dynamic';

type Params = PageProps<'/openings/[id]/checkpoint/[unit]'>;

export async function generateMetadata({ params }: Params) {
  const { id, unit } = await params;
  const found = findUnit(id, unit);
  return { title: found ? `${unitName(found.unit)} checkpoint · ${found.op.name}` : 'Checkpoint' };
}

/** A unit's checkpoint: its one sitting, or, in parts, its first part not yet passed (bookmarks, quests and day records from before parts land here). */
export default async function CheckpointPage({ params }: Params) {
  const { id, unit: key } = await params;
  const found = findUnit(id, key);
  if (!found) notFound();
  const user = await requirePageUser(`/openings/${id}/checkpoint/${key}`);
  const { unit } = found;
  if (unit.parts.length > 1) {
    const progress = await getProgress(user.id, id);
    redirect(checkpointHref(id, partToOpen(unit, progress.get(id) ?? new Map())));
  }
  return <PartSession {...found} userId={user.id} part={unit.parts[0]} />;
}
