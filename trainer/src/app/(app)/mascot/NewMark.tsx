'use client';

import { useState } from 'react';

/** "New" on a piece the learner hadn't seen when the page opened. Opening the page marks it seen and
    refreshes it, so the mark holds what the first render said for as long as the page is open. */
export default function NewMark({ isNew }: { isNew: boolean }) {
  const [wasNew] = useState(isNew);
  return wasNew ? <span className="wardrobe__tag wardrobe__tag--new">New</span> : null;
}
