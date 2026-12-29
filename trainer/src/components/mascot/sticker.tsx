import type { ReactNode } from 'react';

/* The sticker's one trick, shared by Hop and everything he wears: a layer draws its shapes twice,
   first in ink with a fat stroke and then in paint, so the layer gets one clean outline round its
   union and a later layer draws a line where it overlaps. The outline's paint is in mascot.css. */

export function Layer({ weight, children }: { weight?: 'mid' | 'fine'; children: ReactNode }) {
  return (
    <>
      <g className={weight ? `hop-outline hop-outline--${weight}` : 'hop-outline'}>{children}</g>
      {children}
    </>
  );
}

/** A four-pointed spark centred on (x, y). */
export const spark = (x: number, y: number, r: number) => {
  const k = r * 0.32;
  return `M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k} Z`;
};

/** A flame tongue pointing up from its base at the origin, and the yellow core inside it. */
export const FLAME = 'M0 8 C-7 8 -9.5 1 -6.5 -4.5 C-4.5 -8.5 -1 -10.5 0.5 -17 C3.5 -10.5 9.5 -6 8.5 1 C8 6 4.5 8 0 8 Z';
export const FLAME_CORE = 'M0 6 C-3.6 6 -4.6 2 -3 -1.2 C-2 -3.4 0 -5 0.6 -8.5 C2.4 -4.6 4.6 -2 4.2 1.6 C3.8 4.4 2.2 6 0 6 Z';
export const flameAt = (x: number, y: number, scale: number, angle: number) => `translate(${x} ${y}) rotate(${angle}) scale(${scale})`;
