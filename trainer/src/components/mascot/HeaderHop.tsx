import { getFun } from '@/lib/fun';
import HopAvatar from './HopAvatar';
import HopSeed from './HopSeed';

/** The header's profile button: Hop in the gear the learner's level gives him. */
export default async function HeaderHop({ userId }: { userId: string }) {
  const { level } = await getFun(userId);
  return (
    <>
      <HopSeed level={level.level} />
      <HopAvatar level={level.level} />
    </>
  );
}
