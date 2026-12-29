import type { ReactNode } from 'react';
import type { ItemId } from '@/lib/wardrobe';
import { FLAME, FLAME_CORE, Layer, flameAt } from './sticker';

/* What Hop wears, in the same 120-unit box as Hop.tsx. A head piece is drawn in his head's space
   so it tilts with him; neck and back pieces in the figure's. `behind` pieces go under everything,
   `front` adds a part over his neck (the cape's clasp), and `held` hangs from his mouth. */

interface Wear {
  draw: () => ReactNode;
  behind?: boolean;
  held?: boolean;
  front?: () => ReactNode;
}

const LEAF = 'M0 0 C-3 -3.4 -9 -3.6 -13 0 C-9 3.6 -3 3.4 0 0 Z';

/** The laurel's leaves, in pairs along one branch on the near side of his head, pointing forward to where the wreath closes. */
const LAUREL_LEAVES = Array.from({ length: 6 }, (_, i) => {
  const t = 0.08 + i * 0.17;
  const u = 1 - t;
  const x = u * u * 44 + 2 * u * t * 60 + t * t * 84;
  const y = u * u * 24 + 2 * u * t * 8 + t * t * 18;
  const angle = (Math.atan2(2 * u * (8 - 24) + 2 * t * (18 - 8), 2 * u * (60 - 44) + 2 * t * (84 - 60)) * 180) / Math.PI;
  return [34, -34].map((turn) => `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(angle + turn).toFixed(0)})`);
}).flat();

const DAISIES: [number, number][] = [
  [41, 22],
  [50, 15],
  [61, 12],
  [72, 14],
  [81, 21],
];

const CONFETTI: [number, number, string, number][] = [
  [36, 4, 'hop-gold', 20],
  [80, -6, 'hop-plume', -30],
  [86, 10, 'hop-party', 40],
  [30, -8, 'hop-pennant', -10],
];

const SCARF = 'M35.5 71 C50 78 72 74 90.5 60 L92 70.5 C74 84 50 87.5 34.5 81 Z';

export const WEAR: Record<ItemId, Wear> = {
  santa: {
    draw: () => (
      <g className="hop-wear">
        <Layer>
          <path className="hop-red" d="M43 15 C44 -1 57 -11 73 -10 C82 -9.5 88 -4 90.5 5 C84 1.5 78 1.5 72 4 C71.5 8 70 11.5 68 14 Z" />
        </Layer>
        <Layer>
          <circle className="hop-glint" cx="91" cy="7" r="5.6" />
        </Layer>
        <Layer>
          <rect className="hop-glint" x="38" y="10.5" width="34" height="9.5" rx="4.75" transform="rotate(-12 55 15)" />
        </Layer>
        <path className="hop-line hop-line--thin hop-line--plume-shade" d="M58 -6 C64 -8 70 -8 75 -6" />
      </g>
    ),
  },
  party: {
    draw: () => (
      <g className="hop-wear">
        <g transform="rotate(-14 56 14)">
          <Layer>
            <path className="hop-party" d="M44 16 L56 -20 L68 16 Z" />
          </Layer>
          <path className="hop-gold" d="M48.6 2 L63.4 2 L65.4 8 L46.6 8 Z M52.6 -10 L59.4 -10 L60.8 -6 L51.2 -6 Z" />
          <Layer>
            <circle className="hop-plume" cx="56" cy="-21" r="4.2" />
          </Layer>
          <Layer weight="mid">
            <rect className="hop-gold" x="42" y="13.5" width="28" height="5" rx="2.5" />
          </Layer>
        </g>
        {CONFETTI.map(([x, y, paint, angle]) => (
          <rect key={`${x}-${y}`} className={paint} x={x} y={y} width="5" height="2.6" rx="1" transform={`rotate(${angle} ${x} ${y})`} />
        ))}
      </g>
    ),
  },
  witch: {
    draw: () => (
      <g className="hop-wear">
        <Layer>
          <path className="hop-witch" d="M45 15 C49 3 53 -7 62 -16 C64 -11 69 -9 76 -9.5 C70 -5 70 3 71 13 Z" />
        </Layer>
        <Layer>
          <ellipse className="hop-witch" cx="57" cy="15.5" rx="24" ry="5" transform="rotate(-10 57 15.5)" />
        </Layer>
        <path className="hop-flame" d="M46.6 10 C54 8 62 7 70.4 7.4 L70.8 11.6 C62.4 11 54.4 11.8 45.4 14 Z" />
        <Layer weight="fine">
          <rect className="hop-gold" x="55" y="8" width="6" height="5" rx="1" transform="rotate(-6 58 10.5)" />
        </Layer>
      </g>
    ),
  },
  mortarboard: {
    draw: () => (
      <g className="hop-wear">
        <Layer>
          <path className="hop-mortar" d="M47 11 L47 18.5 Q60 25 74 17 L74 9.5 Z" />
        </Layer>
        <Layer>
          <path className="hop-mortar" d="M36 9 L60 0 L86 7 L62 16.5 Z" />
        </Layer>
        <path className="hop-line hop-line--thin hop-line--gold" d="M61 8 L41 12.5 L40 25" />
        <Layer weight="fine">
          <path className="hop-gold" d="M37.6 24 L42.4 24 L43 31 L37 31 Z" />
        </Layer>
        <Layer weight="fine">
          <circle className="hop-gold" cx="61" cy="8" r="2.2" />
        </Layer>
      </g>
    ),
  },
  laurel: {
    draw: () => (
      <g className="hop-wear">
        <path className="hop-line hop-line--strap" d="M44 24 Q60 8 86 19" />
        <path className="hop-line hop-line--trim hop-line--gold-deep" d="M44 24 Q60 8 86 19" />
        <Layer weight="fine">
          {LAUREL_LEAVES.map((t) => (
            <path key={t} className="hop-gold" d={LEAF} transform={t} />
          ))}
        </Layer>
        {LAUREL_LEAVES.map((t) => (
          <path key={t} className="hop-line hop-line--vein hop-line--gold-deep" d="M-1.5 0 L-10 0" transform={t} />
        ))}
        <Layer weight="fine">
          <circle className="hop-plume" cx="41" cy="26" r="2.6" />
        </Layer>
      </g>
    ),
  },
  daisy: {
    draw: () => (
      <g className="hop-wear">
        <path className="hop-line hop-line--strap" d="M40 24 Q60 4 82 22" />
        <path className="hop-line hop-line--trim hop-line--leaf" d="M40 24 Q60 4 82 22" />
        {DAISIES.map(([x, y], i) => (
          <g key={x}>
            <Layer weight="fine">
              {Array.from({ length: 6 }, (_, k) => (
                <ellipse key={k} className="hop-glint" cx={x} cy={y - 4} rx="2.1" ry="3.6" transform={`rotate(${k * 60 + i * 12} ${x} ${y})`} />
              ))}
            </Layer>
            <Layer weight="fine">
              <circle className="hop-gold" cx={x} cy={y} r="2.3" />
            </Layer>
          </g>
        ))}
      </g>
    ),
  },
  winter: {
    draw: () => (
      <g className="hop-wear">
        <Layer>
          <path className="hop-red" d={SCARF} />
          <path className="hop-red" d="M38 76 L33 99 L43 99.5 L46.5 78.5 Z" />
        </Layer>
        <path
          className="hop-glint"
          d="M35.2 89 L44.6 89.6 L44 93 L34.4 92.6 Z M48 76.4 L53.6 76.8 L54 86.4 L48.4 86 Z M64 73.6 L69.6 72.6 L71 82.6 L65.4 83.6 Z M79 66.8 L84 64 L86.4 73.4 L81.2 76.2 Z"
        />
        <path className="hop-line hop-line--thin hop-line--glint" d="M34 99 L33.5 103 M37.5 99.3 L37.3 103.3 M41 99.4 L41 103.4" />
      </g>
    ),
  },
  ember: {
    draw: () => (
      <g className="hop-wear">
        <Layer>
          <path className="hop-flame" d={SCARF} />
          <path className="hop-flame" d="M38 76 L33.5 96 L46.5 96.5 L46.5 78.5 Z" />
          <path className="hop-flame" d={FLAME} transform={flameAt(36.5, 99, 0.62, 180)} />
          <path className="hop-flame" d={FLAME} transform={flameAt(43.5, 99.5, 0.5, 190)} />
        </Layer>
        <path className="hop-flame-core" d={FLAME_CORE} transform={flameAt(36.5, 98.4, 0.62, 180)} />
        <path className="hop-line hop-line--trim hop-line--flame-core" d="M38 78.4 C52 82 72 78 90 66" />
      </g>
    ),
  },
  bowtie: {
    draw: () => (
      <g className="hop-wear">
        <Layer>
          <path className="hop-red" d="M39 74 L25.5 65.5 C23 71 23 78.5 25.5 83 Z" />
          <path className="hop-red" d="M39 74 L52.5 65.5 C55 71 55 78.5 52.5 83 Z" />
        </Layer>
        <Layer>
          <rect className="hop-plume-shade" x="35" y="69.8" width="8" height="8.6" rx="2.6" />
        </Layer>
        <g className="hop-glint">
          <circle cx="29" cy="71.5" r="1.4" />
          <circle cx="29.6" cy="78" r="1.4" />
          <circle cx="49" cy="71.5" r="1.4" />
          <circle cx="48.4" cy="78" r="1.4" />
        </g>
      </g>
    ),
  },
  pennant: {
    behind: true,
    draw: () => (
      <g className="hop-wear hop__banner">
        <Layer>
          <rect className="hop-shade" x="98" y="6" width="4" height="96" rx="2" />
          <path className="hop-pennant hop__flag" d="M102 9 L126 18 L102 28 Z" />
          <circle className="hop-gold" cx="100" cy="5" r="3.4" />
        </Layer>
        <path className="hop-line hop-line--trim hop-line--glint hop__flag" d="M102 23.5 L114 18.8" />
      </g>
    ),
  },
  cape: {
    behind: true,
    draw: () => (
      <g className="hop-wear">
        <Layer>
          <path className="hop-felt" d="M66 50 C84 40 102 48 108 66 C113 82 118 98 124 112 C112 116 96 116 80 113 C90 98 92 80 84 64 Z" />
        </Layer>
        <path className="hop-line hop-line--gold" d="M80.5 112.6 C96 115.6 112 115.6 123.5 111.6" />
        <path className="hop-line hop-line--thin hop-line--felt-light" d="M100 62 C106 78 110 94 113 110 M92 70 C97 84 99 98 100 112" />
      </g>
    ),
    front: () => (
      <g className="hop-wear">
        <Layer>
          <path className="hop-felt" d="M37 69 C52 72 70 66 84 54 L88 61 C74 74 54 80 36.5 77 Z" />
        </Layer>
        <path className="hop-line hop-line--trim hop-line--gold" d="M37.5 76.4 C54 79 73 73 87.4 60.6" />
        <Layer weight="mid">
          <circle className="hop-gold" cx="40" cy="73" r="3.8" />
        </Layer>
      </g>
    ),
  },
  pumpkin: {
    held: true,
    draw: () => (
      <g className="hop-wear">
        <path className="hop-line" d="M25 61 C19 66 13 72 12 79 M25 61 C29 67 31 73 31 79" />
        <Layer>
          <path className="hop-pumpkin" d="M6 86 C6 78 13 75.5 21.5 75.5 C30 75.5 37 78 37 86 C37 95 30 99 21.5 99 C13 99 6 95 6 86 Z" />
        </Layer>
        <path className="hop-line hop-line--thin hop-line--pumpkin-rib" d="M14 77.5 C11.5 84 11.5 92 14 97 M29 77.5 C31.5 84 31.5 92 29 97" />
        <path
          className="hop-ink"
          d="M12.5 84 L16.5 80.6 L18 85 Z M25 85 L26.5 80.6 L30.5 84 Z M13 89 Q21.5 95 30 89 L27.4 91.8 L25 90.6 L22.6 92.4 L20.4 90.6 L18 92.2 L15.6 90.8 Z"
        />
        <Layer weight="mid">
          <rect className="hop-handle" x="4.5" y="73.5" width="34" height="4.5" rx="2.25" />
        </Layer>
      </g>
    ),
  },
};
