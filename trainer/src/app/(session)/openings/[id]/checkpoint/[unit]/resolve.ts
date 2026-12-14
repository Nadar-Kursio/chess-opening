import { getOpening, hasOpening } from '@/lib/content';
import { chapters } from '@/lib/course';
import { coursePath, unitByKey } from '@/lib/units';

/** A course's unit by its key, as a checkpoint address names it, with the path it is on. */
export function findUnit(id: string, key: string) {
  if (!hasOpening(id)) return null;
  const op = getOpening(id);
  const chs = chapters(op);
  const path = coursePath(op.progression.stages, chs);
  const unit = unitByKey(path, key);
  return unit ? { op, chs, path, unit } : null;
}

export type FoundUnit = NonNullable<ReturnType<typeof findUnit>>;
