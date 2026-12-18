import { notFound, redirect } from 'next/navigation';
import { getProgress } from '@/lib/progress';
import { requirePageUser } from '@/lib/session';
import { checkpointHref, isInParts, partToOpen, unitCheckpointName } from '@/lib/units';
import PartSession from './PartSession';
import { findUnit } from './resolve';

export const dynamic = 'force-dynamic';

type Params = PageProps<'/openings/[id]/checkpoint/[unit]'>;

export async function generateMetadata({ params }: Params) {
  const { id, unit } = await params;
  const found = findUnit(id, unit);
  return { title: found ? `${unitCheckpointName(found.unit)} · ${found.op.name}` : 'Checkpoint' };
}

/** A unit's checkpoint: its one sitting, or, in parts, its first part not yet passed (bookmarks, quests and day records from before parts land here). */
export default async function CheckpointPage({ params }: Params) {
  const { id, unit: key } = await params;
  const found = findUnit(id, key);
  if (!found) notFound();
  const { unit } = found;
  const user = await requirePageUser(checkpointHref(id, unit));
  if (isInParts(unit)) {
    const progress = await getProgress(user.id, id);
    redirect(checkpointHref(id, partToOpen(unit, progress.get(id) ?? new Map())));
  }
  return <PartSession {...found} userId={user.id} part={unit.parts[0]} />;
}
