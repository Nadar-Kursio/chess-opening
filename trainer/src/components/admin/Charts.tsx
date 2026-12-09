'use client';

import { useRef, useState } from 'react';
import { TableView, Tip, niceMax, within, type TipState } from '@/components/stats/Charts';
import type { Point } from '@/lib/admin/metrics';

/* The admin pages' columns, in the stats page's chrome: one hue, a tooltip on each mark and the
   numbers in a table under it. */

/**
 * One count per column, oldest or smallest first. `axis` names the first, middle and last column
 * under the chart; `isLastPartial` fades the last column, for a day or week still in progress.
 */
export function Columns({
  points,
  axis,
  noun,
  isLastPartial = false,
}: {
  points: Point[];
  axis: [string, string, string];
  noun: [string, string];
  isLastPartial?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<TipState | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const top = niceMax(Math.max(...points.map((p) => p.value)));
  const count = (n: number) => `${n} ${n === 1 ? noun[0] : noun[1].toLowerCase()}`;
  const last = points.length - 1;
  return (
    <>
      <div className="viz" ref={box} onPointerLeave={() => (setTip(null), setHovered(null))}>
        <div className="viz__plot">
          <div className="viz__grid" aria-hidden="true">
            {[0, top / 2, top].map((v) => (
              <span key={v} className="viz__gridline" style={{ bottom: `${(v / top) * 100}%` }}>
                <i>{v}</i>
              </span>
            ))}
          </div>
          <div className={`viz__cols${points.length > 45 ? ' viz__cols--dense' : ''}`} role="img" aria-label={`${noun[1]} by ${axis[0]} to ${axis[2]}`}>
            {points.map((p, i) => (
              <span
                key={p.label}
                className={`viz__col${hovered === i ? ' viz__col--on' : ''}`}
                onPointerMove={(e) => {
                  setHovered(i);
                  setTip({ ...within(e, box.current), value: count(p.value), label: p.label });
                }}
              >
                {p.value ? (
                  <span className="viz__stack" style={{ height: `${(p.value / top) * 100}%` }}>
                    <span className={`viz__seg admin-seg${isLastPartial && i === last ? ' admin-seg--partial' : ''}`} />
                  </span>
                ) : null}
              </span>
            ))}
          </div>
        </div>
        <div className="viz__x" aria-hidden="true">
          {axis.map((a) => (
            <span key={a}>{a}</span>
          ))}
        </div>
        <Tip tip={tip} />
      </div>
      <TableView caption={noun[1]} head={['', noun[1]]} rows={points.map((p) => [p.label, p.value])} />
    </>
  );
}
