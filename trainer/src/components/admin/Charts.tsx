'use client';

import { useRef, useState } from 'react';
import { TableView, Tip, fmtDay, niceMax, within, type TipState } from '@/components/stats/Charts';

/* The admin pages' charts, in the stats page's chrome: one hue, a tooltip on each mark and the
   numbers in a table under it. */

/** A count per day or per week, oldest first; the last one is still in progress. */
export function Columns({ points, period, noun }: { points: { day: string; value: number }[]; period: 'day' | 'week'; noun: [string, string] }) {
  const box = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<TipState | null>(null);
  const [active, setActive] = useState<number | null>(null);
  const top = niceMax(Math.max(...points.map((p) => p.value)));
  const when = (day: string) => (period === 'week' ? `Week of ${fmtDay(day, { day: 'numeric', month: 'short' })}` : fmtDay(day));
  const count = (n: number) => `${n} ${n === 1 ? noun[0] : noun[1]}`;
  const last = points.length - 1;
  return (
    <>
      <div className="viz" ref={box} onPointerLeave={() => (setTip(null), setActive(null))}>
        <div className="viz__plot">
          <div className="viz__grid" aria-hidden="true">
            {[0, top / 2, top].map((v) => (
              <span key={v} className="viz__gridline" style={{ bottom: `${(v / top) * 100}%` }}>
                <i>{v}</i>
              </span>
            ))}
          </div>
          <div className={`viz__cols${points.length > 45 ? ' viz__cols--dense' : ''}`} role="img" aria-label={`${noun[1]} each ${period}, latest ${points[last].value}`}>
            {points.map((p, i) => (
              <span
                key={p.day}
                className={`viz__col${active === i ? ' viz__col--on' : ''}`}
                onPointerMove={(e) => {
                  setActive(i);
                  setTip({ ...within(e, box.current), value: count(p.value), label: `${when(p.day)}${i === last ? ', so far' : ''}` });
                }}
              >
                {p.value ? (
                  <span className="viz__stack" style={{ height: `${(p.value / top) * 100}%` }}>
                    <span className={`viz__seg admin-seg${i === last ? ' admin-seg--now' : ''}`} />
                  </span>
                ) : null}
              </span>
            ))}
          </div>
        </div>
        <div className="viz__x" aria-hidden="true">
          <span>{fmtDay(points[0].day, { day: 'numeric', month: 'short' })}</span>
          <span>{fmtDay(points[Math.floor(points.length / 2)].day, { day: 'numeric', month: 'short' })}</span>
          <span>{period === 'week' ? 'This week' : 'Today'}</span>
        </div>
        <Tip tip={tip} />
      </div>
      <TableView caption={`${noun[1]} each ${period}`} head={[period === 'week' ? 'Week of' : 'Day', noun[1]]} rows={points.map((p) => [p.day, p.value])} />
    </>
  );
}
