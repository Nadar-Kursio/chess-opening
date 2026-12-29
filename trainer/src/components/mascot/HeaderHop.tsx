import { getFun } from '@/lib/fun';
import { getWardrobe } from '@/lib/wardrobeData';
import HopAvatar from './HopAvatar';
import HopSeed from './HopSeed';

/** The header's profile button: Hop in the gear the learner's level gives him and the outfit he wears. */
export default async function HeaderHop({ userId }: { userId: string }) {
  const [{ level }, { outfit }] = await Promise.all([getFun(userId), getWardrobe(userId)]);
  return (
    <>
      <HopSeed level={level.level} outfit={outfit} />
      <HopAvatar level={level.level} outfit={outfit} />
    </>
  );
}
