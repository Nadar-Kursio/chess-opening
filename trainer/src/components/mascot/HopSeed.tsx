'use client';

import { useEffect } from 'react';
import type { Outfit } from '@/lib/wardrobe';
import { updateHop } from './store';

/** Hands the server's level and Hop's outfit to the page's client components. */
export default function HopSeed({ level, outfit }: { level: number; outfit: Outfit }) {
  const { head, neck, back } = outfit;
  useEffect(() => updateHop({ level, outfit: { head, neck, back } }), [level, head, neck, back]);
  return null;
}
