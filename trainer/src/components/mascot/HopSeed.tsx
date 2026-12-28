'use client';

import { useEffect } from 'react';
import { updateHop } from './store';

/** Hands the server's level to the page's client components. */
export default function HopSeed({ level }: { level: number }) {
  useEffect(() => updateHop({ level }), [level]);
  return null;
}
