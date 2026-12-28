import { Suspense } from 'react';
import { getFun } from '@/lib/fun';
import HopSeed from './HopSeed';

/**
 * For pages without the header: tells the coach panel, the end screens and the level-up card which
 * gear Hop wears. Streamed in after the board, since nothing on it waits for the level.
 */
export default function SessionHop({ userId }: { userId: string }) {
  return (
    <Suspense fallback={null}>
      <Seed userId={userId} />
    </Suspense>
  );
}

async function Seed({ userId }: { userId: string }) {
  return <HopSeed level={(await getFun(userId)).level.level} />;
}
