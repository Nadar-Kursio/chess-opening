import { Suspense } from 'react';
import { getFun } from '@/lib/fun';
import { getWardrobe } from '@/lib/wardrobeData';
import HopSeed from './HopSeed';

/**
 * For pages without the header: tells the coach panel, the end screens and the level-up card which
 * gear and outfit Hop wears. Streamed in after the board, since nothing on it waits for the level.
 */
export default function SessionHop({ userId }: { userId: string }) {
  return (
    <Suspense fallback={null}>
      <Seed userId={userId} />
    </Suspense>
  );
}

async function Seed({ userId }: { userId: string }) {
  const [{ level }, { outfit }] = await Promise.all([getFun(userId), getWardrobe(userId)]);
  return <HopSeed level={level.level} outfit={outfit} />;
}
