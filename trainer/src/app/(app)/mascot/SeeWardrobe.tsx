'use client';

import { useEffect } from 'react';
import { seeWardrobe } from '@/app/wardrobe-actions';

/** Opening the wardrobe is seeing what's new in it, so Home's note about it goes. */
export default function SeeWardrobe() {
  useEffect(() => {
    void seeWardrobe();
  }, []);
  return null;
}
