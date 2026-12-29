'use client';

import Link from 'next/link';
import { evolutionFor } from '@/lib/mascots';
import type { Outfit } from '@/lib/wardrobe';
import Hop from './Hop';
import { useHopStore } from './store';

export default function HopAvatar({ level, outfit }: { level: number; outfit: Outfit }) {
  const live = useHopStore();
  return (
    <Link href="/profile" className="avatar hop-disc" aria-label="Your profile">
      <Hop stage={evolutionFor(live?.level ?? level).stage} outfit={live?.outfit ?? outfit} size="xs" />
    </Link>
  );
}
