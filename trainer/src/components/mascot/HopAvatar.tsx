'use client';

import Link from 'next/link';
import { evolutionFor } from '@/lib/mascots';
import Hop from './Hop';
import { useHopStore } from './store';

export default function HopAvatar({ level }: { level: number }) {
  const live = useHopStore();
  return (
    <Link href="/profile" className="avatar hop-disc" aria-label="Your profile">
      <Hop stage={evolutionFor(live?.level ?? level).stage} size="xs" />
    </Link>
  );
}
