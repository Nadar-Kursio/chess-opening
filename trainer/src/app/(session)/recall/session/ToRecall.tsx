'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** A round that starts with nothing to ask: the Recall page, or the chapter's, is the caught-up screen. */
export default function ToRecall({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    router.replace(href);
  }, [router, href]);
  return null;
}
