import { useId } from 'react';
import type { CrownLevel } from '@/lib/crowns';
import { EVOLUTIONS, type HopState } from '@/lib/mascots';
import { BARE, type Outfit } from '@/lib/wardrobe';
import { WEAR } from './HopWear';
import { FLAME, FLAME_CORE, Layer, flameAt, spark } from './sticker';
import '@/app/mascot.css';

/* Hop, drawn as a sticker: chunky shapes, one ink outline and a light rim like a die-cut vinyl
   toy, facing left like the knight on the board, in a 120-unit box with his base on y = 116. Every
   part is a named group so a state is a pose (a class on the svg) plus, where motion is allowed, an
   animation of that pose; the colours are classes in mascot.css. At the small sizes he drops the
   fine detail and his outline thickens, so he still reads at 24px. */

type HopSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SMALL: HopSize[] = ['xs', 'sm'];

const HEAD = 'M18 42 C24 31 36 21 50 17.5 C66 13 82 21 83.5 39 C84.5 53 75 63 60 64.5 C50 65.5 42 63.5 27 64.5 C19 65 13.5 59 13.5 52.5 C13.5 47.5 15 44.5 18 42 Z';
const NEAR_EAR = 'M55 22 C52 11 55.5 2 63 -2.5 C70 4.5 72 14 67.5 23 Z';
const INNER_EAR = 'M59 19 C58 12 60 6.4 63 3 C66.2 7.6 67.2 13 65.2 19.6 Z';
const FAR_EAR = 'M67 22 C67 12 72 5 78 3 C80 10 78 18 73 24 Z';
const FORELOCK =
  'M42.5 23 C40.5 15.5 45 9.5 51.5 9 C50 11.5 50.3 13.6 51.5 15.2 C53.5 12 56.6 10.8 60 11.4 C57.8 13.4 57.2 16 57.8 19 C52.6 18.8 47.2 20.4 42.5 23 Z';
const NECK = 'M38 101 C32.5 90 32.5 78 42 68 L62 58 L82 38 C92.5 54 93.5 82 85.5 101 Z';
const CHEST = 'M38 101 C32.5 90 32.5 78 42 68 L50 66 C44.5 76 44 90 52.5 101 Z';
const NECK_SHADE = 'M82 40 C91 56 92.5 80 85.5 101 L79 101 C85 82 85 58 78 44 Z';

/** The mane as round tufts, [cx, cy, r]: a short crest on the foal, the full run from the squire on. */
const TUFTS: [number, number, number][] = [
  [72, 14, 8],
  [83, 22, 9],
  [90, 36, 9.5],
  [94, 52, 9.5],
  [94, 68, 9],
  [91, 84, 8],
];
const FOAL_TUFTS: [number, number, number][] = [
  [72, 15, 7],
  [82, 23, 7.5],
  [88, 35.5, 7.5],
  [91, 49, 7],
];
/** Each tuft catches fire where it grows: base, scale and lean of its tongue. */
const TONGUES = TUFTS.map(([x, y], i) => flameAt(x + 1, y + 3, 1.05 - i * 0.04, 22 + i * 6));
const CORES = TUFTS.map(([x, y], i) => flameAt(x + 1, y + 3.5, 1.05 - i * 0.04, 22 + i * 6));

const EYE = { x: 55, y: 37 };

const fireOf = (heat: number) => (heat >= 10 ? 'flame' : heat >= 5 ? 'ember' : heat >= 3 ? 'sparks' : null);

type Face = 'idle' | 'wide' | 'closed' | 'wince' | 'drowsy' | 'fired';

function faceFor(state: HopState, fire: string | null): Face {
  if (state === 'crown' || state === 'levelup') return 'closed';
  if (state === 'wince' || state === 'drowsy') return state;
  if (state === 'found' || state === 'ready') return 'wide';
  return fire ? 'fired' : 'idle';
}

const BROWS: Record<Face, string> = {
  idle: 'M48 27.5 Q55 24 62 26.5',
  wide: 'M48 24.5 Q55 19.5 62 23',
  closed: 'M48 25 Q55 20 62 23.5',
  wince: 'M48 23 Q55 24.5 62 28',
  drowsy: 'M48 29.5 Q55 28 62 30',
  fired: 'M46.5 28.5 L63 22.5',
};

function Eye({ face, small }: { face: Face; small: boolean }) {
  const { x, y } = EYE;
  if (face === 'closed') return <path className="hop-line hop-line--bold" d={`M${x - 6} ${y + 2} Q${x} ${y - 6.5} ${x + 6} ${y + 2}`} />;
  if (face === 'wince') return <path className="hop-line hop-line--bold" d={`M${x - 5.5} ${y - 6} L${x + 5} ${y} L${x - 5.5} ${y + 6}`} />;
  if (small) {
    return (
      <g className="hop__eye">
        <ellipse className="hop-ink" cx={x} cy={y} rx="7" ry="8.6" />
        <circle className="hop-glint" cx={x - 2} cy={y - 3} r="2.6" />
      </g>
    );
  }
  return (
    <g className="hop__eye">
      <ellipse className="hop-ink" cx={x} cy={y} rx="6.7" ry={face === 'wide' ? 9 : 8.4} />
      <circle className="hop-glint" cx={x - 2.2} cy={y - 3.4} r="2.8" />
      <circle className="hop-glint" cx={x + 2.8} cy={y + 3.4} r="1.25" />
      {face === 'fired' ? (
        <g className="hop__lid">
          <path className="hop-coat" d={`M${x - 8} ${y - 10} L${x + 8} ${y - 10} L${x + 8} ${y - 3} Q${x} ${y - 6.5} ${x - 8} ${y - 1.5} Z`} />
          <path className="hop-line" d={`M${x - 7.4} ${y - 1.8} Q${x} ${y - 6.2} ${x + 7.4} ${y - 3.6}`} />
        </g>
      ) : null}
      {face === 'drowsy' ? (
        <g className="hop__lid">
          <path className="hop-coat" d={`M${x - 8} ${y - 11} L${x + 8} ${y - 11} L${x + 8} ${y + 1.5} Q${x} ${y + 3.5} ${x - 8} ${y + 1} Z`} />
          <path className="hop-line" d={`M${x - 7.4} ${y + 1} Q${x} ${y + 3.6} ${x + 7.4} ${y + 1.4}`} />
        </g>
      ) : null}
    </g>
  );
}

function Mouth({ face, state }: { face: Face; state: HopState }) {
  if (face === 'closed' || state === 'found') {
    return (
      <g className="hop__mouth">
        <path className="hop-ink hop-ink--edged" d="M16 56.5 C18 64 28.5 65.5 33.5 57.5 C27.5 59.6 21.5 59.2 16 56.5 Z" />
        <path className="hop-blush" d="M20.6 61.2 C23.6 63.4 27.6 63.2 30 61 C27 60.6 23.6 60.6 20.6 61.2 Z" />
      </g>
    );
  }
  if (face === 'fired') {
    return (
      <g className="hop__mouth">
        <path className="hop-ink hop-ink--edged" d="M15.5 56 C18.5 63.5 29.5 64.5 34.5 56.5 C28 58.8 21.5 58.6 15.5 56 Z" />
        <path className="hop-glint" d="M18.6 57.6 C23 59.4 28.4 59.3 32.2 57.9 L31.2 59.8 C27.2 61 22.6 61 19.4 59.6 Z" />
      </g>
    );
  }
  const d = {
    wide: 'M16.5 56.5 Q23.5 63.5 31.5 57.5',
    wince: 'M17 59.5 Q20.5 56.5 24 59 Q27.5 61.5 31 58',
    drowsy: 'M19 58.6 Q23.5 60.4 28 58.8',
    idle: 'M17 57.8 Q23.5 61.8 30.5 58.6',
  }[face];
  return <path className="hop-line hop__mouth" d={d} />;
}

function Sparks({ at }: { at: [number, number, number][] }) {
  return (
    <g className="hop__sparks">
      <Layer weight="fine">
        {at.map(([x, y, r]) => (
          <path key={`${x}-${y}`} className="hop-gold" d={spark(x, y, r)} />
        ))}
      </Layer>
    </g>
  );
}

const FOUND_SPARKS: [number, number, number][] = [
  [16, 26, 6.5],
  [6, 40, 3.6],
  [100, 14, 4],
];
const FIRE_SPARKS: [number, number, number][] = [
  [108, 20, 6],
  [114, 50, 4],
  [92, -4, 3.6],
];
const CROWN_SPARKS: [number, number, number][] = [
  [30, -10, 4],
  [82, -14, 4.6],
  [90, 4, 3],
];

function CrownShape({ x, y, scale, className, level }: { x: number; y: number; scale: number; className: string; level?: CrownLevel }) {
  return (
    <g className={className} data-level={level}>
      <g transform={`translate(${x} ${y}) scale(${scale})`}>
        <Layer weight="mid">
          <path className="hop-crown" d="M-13 6 L-15.5 -8 L-7 -2 L0 -12 L7 -2 L15.5 -8 L13 6 Z" />
          <rect className="hop-crown" x="-13.5" y="3" width="27" height="5" rx="1.5" />
        </Layer>
        <circle className="hop-plume" cx="0" cy="-1" r="2.4" />
        <circle className="hop-glint hop-soft" cx="-8" cy="1" r="1.3" />
      </g>
    </g>
  );
}

/** The squire's saddle cloth and every stage after: club felt trimmed in gold, chequered for the champion. */
function Blanket({ stage }: { stage: number }) {
  return (
    <g className="hop__blanket">
      <Layer>
        <path
          className="hop-felt"
          d="M30 100.5 C34 91.5 62 87.5 91 92.5 C93 96.5 94 100.5 93.5 104.5 C86 109 76 107 66 107 C56 107 48 111 38 110 C33 109.5 30 106 30 100.5 Z"
        />
      </Layer>
      {stage >= 3 ? (
        <path
          className="hop-gold"
          d="M40 96 h5.4 v4.6 h-5.4 Z M52 94 h5.4 v4.6 h-5.4 Z M64 93 h5.4 v4.6 h-5.4 Z M76 93 h5.4 v4.6 h-5.4 Z M46 101 h5.4 v4.6 h-5.4 Z M58 99.5 h5.4 v4.6 h-5.4 Z M70 99 h5.4 v4.6 h-5.4 Z M82 98.5 h5.4 v4.6 h-5.4 Z"
        />
      ) : null}
      <path className="hop-line hop-line--trim hop-line--gold" d="M31.5 104 C36 108 42 110 49 109.6 C56 109.2 59 106 66 106 C74 106 80 108 92.5 104" />
    </g>
  );
}

function Breastplate() {
  return (
    <g className="hop__peytral">
      <Layer>
        <path className="hop-steel" d="M38 101 C32.5 90 32.5 78 42 68 L50.5 66 C45 76 44.5 90 53 101 Z" />
      </Layer>
      <path className="hop-line hop-line--trim hop-line--gold" d="M50.5 66 C45 76 44.5 90 53 101" />
      <g className="hop-steel-shade">
        <circle cx="40" cy="76" r="1.5" />
        <circle cx="39.4" cy="85" r="1.5" />
        <circle cx="42" cy="94" r="1.5" />
      </g>
    </g>
  );
}

function Bridle() {
  const straps = ['M29 39 C35 44.5 38 52 39.5 63', 'M38.5 52 C49 50 60 48 70.5 37.5'];
  return (
    <g className="hop__bridle">
      {straps.map((d) => (
        <g key={d}>
          <path className="hop-line hop-line--strap" d={d} />
          <path className="hop-line hop-line--strap-core" d={d} />
        </g>
      ))}
      <Layer weight="fine">
        <circle className="hop-gold" cx="38.4" cy="52" r="2.8" />
      </Layer>
    </g>
  );
}

/** The armoured knight's chanfron: a plate from the brow down the nose, edged in gold, with a boss on the forehead. */
function Chanfron() {
  return (
    <g className="hop__chanfron">
      <Layer>
        <path className="hop-steel" d="M51 17.5 C40 20 30 28 21.5 38.5 C20.5 41.5 23.5 43.6 27.5 43.4 L41 40.6 C43 33.5 46 27.5 52.5 23 Z" />
      </Layer>
      <path className="hop-line hop-line--trim hop-line--gold" d="M27.5 43.4 L41 40.6 C43 33.5 46 27.5 52.5 23" />
      <path className="hop-line hop-line--thin hop-line--steel" d="M46 20 C38 25 31 32 26 39.5" />
      <Layer weight="fine">
        <circle className="hop-gold" cx="44" cy="26" r="2.4" />
      </Layer>
    </g>
  );
}

function Plume() {
  return (
    <g className="hop__plume">
      <Layer>
        <path className="hop-plume-shade" d="M64 14 C64 4 71 -3 80 -5 C77 0 78 4 81 6 C75 7 71 10 70 15 Z" />
        <path className="hop-plume" d="M58 15 C55 5 60 -4 69 -8 C66 -2 67 2 70 4 C64 6 62 10 63 15 Z" />
        <rect className="hop-gold" x="57.5" y="12.5" width="13" height="5" rx="2" />
      </Layer>
    </g>
  );
}

function Banner() {
  return (
    <g className="hop__banner">
      <Layer>
        <rect className="hop-shade" x="102" y="14" width="4" height="98" rx="2" />
        <path className="hop-felt hop__flag" d="M106 18 L124 20.5 L116.5 30 L124 39.5 L106 38 Z" />
        <circle className="hop-gold" cx="104" cy="12" r="3.6" />
      </Layer>
      <path className="hop-gold hop__flag" d="M108 22 h4 v4 h-4 Z M112 26 h4 v4 h-4 Z M108 30 h4 v4 h-4 Z M112 34 h4 v3.4 h-4 Z" />
    </g>
  );
}

function Zs() {
  return (
    <g className="hop__zs">
      <path className="hop-z" d="M22 12 h7 l-7 8 h7" />
      <path className="hop-z hop-z--small" d="M12 0 h5 l-5 5.5 h5" />
    </g>
  );
}

/** The figure itself, for Hop's own svg and for the logo, which stands him on board squares. */
export function HopFigure({
  stage = 0,
  state = 'idle',
  heat = 0,
  crown,
  outfit = BARE,
  small = false,
  rim = true,
}: {
  stage?: number;
  state?: HopState;
  heat?: number;
  crown?: CrownLevel;
  outfit?: Outfit;
  small?: boolean;
  rim?: boolean;
}) {
  const clip = useId();
  const s = EVOLUTIONS[Math.max(0, Math.min(EVOLUTIONS.length - 1, stage))].stage;
  const fire = fireOf(heat);
  const face = faceFor(state, fire);
  const head = outfit.head ? WEAR[outfit.head] : null;
  const neck = outfit.neck ? WEAR[outfit.neck] : null;
  const back = outfit.back ? WEAR[outfit.back] : null;

  const mane =
    fire === 'flame'
      ? TONGUES.map((t) => (
          <g key={t} transform={t}>
            <path className="hop-flame hop__tongue" d={FLAME} />
          </g>
        ))
      : (s === 0 ? FOAL_TUFTS : TUFTS).map(([cx, cy, r]) => (
          <circle key={`${cx}-${cy}`} className={fire === 'ember' ? 'hop-ember hop__tuft' : 'hop-shade hop__tuft'} cx={cx} cy={cy} r={r} />
        ));
  const farEar = (
    <g className="hop__follow">
      <path className="hop-shade hop__ear hop__ear--far" d={FAR_EAR} />
    </g>
  );
  const base = (
    <>
      <rect className="hop-coat" x="22" y="102" width="76" height="11" rx="5.5" />
      <rect className="hop-felt" x="25" y="108.5" width="70" height="7" rx="3" />
      <ellipse className="hop-coat-deep" cx="60" cy="100.5" rx="26" ry="5.2" />
    </>
  );
  const neckShape = <path className="hop-coat" d={NECK} />;
  const headShapes = (
    <>
      <path className="hop-coat" d={HEAD} />
      <path className="hop-coat hop__ear hop__ear--near" d={NEAR_EAR} />
    </>
  );

  return (
    <g className="hop__fig">
      <g className="hop__breath">
        {rim ? (
          <g className="hop-rim">
            {mane}
            {farEar}
            {base}
            {neckShape}
            <g className="hop__head">{headShapes}</g>
          </g>
        ) : null}
        {back?.behind ? back.draw() : null}
        {s >= 3 && !back ? <Banner /> : null}
        <g className="hop__mane">
          <Layer>
            {mane}
            {farEar}
          </Layer>
          {fire === 'flame' && !small
            ? CORES.map((t) => (
                <g key={t} transform={t}>
                  <path className="hop-flame-core hop__tongue" d={FLAME_CORE} />
                </g>
              ))
            : null}
        </g>
        <Layer>{base}</Layer>
        {small ? null : <path className="hop-line hop-line--thin hop-line--shade hop-soft" d="M36 100 Q60 106 84 100" />}
        <Layer>{neckShape}</Layer>
        {small ? null : (
          <>
            <path className="hop-coat-deep" d={NECK_SHADE} />
            {s < 2 ? <path className="hop-cream" d={CHEST} /> : null}
            {s >= 1 ? <Blanket stage={s} /> : null}
            {s >= 2 ? <Breastplate /> : null}
          </>
        )}
        {neck ? neck.draw() : null}
        {back?.front ? back.front() : null}
        <g className="hop__head">
          <Layer>{headShapes}</Layer>
          <clipPath id={clip}>
            <path d={HEAD} />
          </clipPath>
          <ellipse className="hop-cream" cx="29" cy="52.5" rx="15.5" ry="13" clipPath={`url(#${clip})`} />
          {small ? null : (
            <>
              <path className="hop-cream hop__ear hop__ear--near" d={INNER_EAR} />
              <ellipse className="hop-blush hop-soft" cx="49" cy="53.5" rx="4.6" ry="2.8" />
              <ellipse className="hop-ink" cx="20.5" cy="48" rx="1.9" ry="2.7" transform="rotate(20 20.5 48)" />
              <Mouth face={face} state={state} />
              {s === 1 ? <Bridle /> : null}
              {s >= 2 ? <Chanfron /> : null}
              {head ? null : (
                <Layer weight="mid">
                  <path className="hop-shade" d={FORELOCK} />
                </Layer>
              )}
            </>
          )}
          <Eye face={face} small={small} />
          {small ? null : <path className="hop-line hop-line--bold hop__brow" d={BROWS[face]} />}
          {head ? head.draw() : null}
          {!head && !small && s === 2 ? <Plume /> : null}
          {!head && !small && s >= 3 ? <CrownShape className="hop__crown" x={60} y={6} scale={0.72} /> : null}
          {back?.held ? back.draw() : null}
        </g>
      </g>
      {state === 'found' ? <Sparks at={FOUND_SPARKS} /> : null}
      {fire ? <Sparks at={FIRE_SPARKS} /> : null}
      {state === 'crown' ? (
        <>
          <CrownShape className="hop__prize" x={55} y={-9} scale={1} level={crown} />
          <Sparks at={CROWN_SPARKS} />
        </>
      ) : null}
      {state === 'drowsy' ? <Zs /> : null}
    </g>
  );
}

export default function Hop({
  stage = 0,
  state = 'idle',
  size = 'md',
  heat = 0,
  crown,
  outfit,
  shadow = false,
  live = false,
  label,
  className,
}: {
  /** The evolution, 0 to 3 (EVOLUTIONS). */
  stage?: number;
  state?: HopState;
  size?: HopSize;
  /** The combo run while fired up: 3, 5 and 10 each burn brighter. */
  heat?: number;
  /** The crown just earned, for the crown state. */
  crown?: CrownLevel;
  /** What he wears from his wardrobe; bare without one. */
  outfit?: Outfit;
  /** A dark silhouette: an evolution the learner hasn't reached yet. */
  shadow?: boolean;
  /** He breathes, blinks and flickers: only where he is the subject, since every looping frame repaints. */
  live?: boolean;
  /** Spoken name; without one the drawing is decoration beside its own text. */
  label?: string;
  className?: string;
}) {
  const small = SMALL.includes(size);
  const evolution = EVOLUTIONS[Math.max(0, Math.min(EVOLUTIONS.length - 1, stage))];
  const fire = fireOf(heat);
  const classes = [
    'hop',
    `hop--${size}`,
    `hop--${state}`,
    `hop--${evolution.id}`,
    small ? 'hop--small' : '',
    fire ? `hop--${fire}` : '',
    shadow ? 'hop--shadow' : '',
    live ? 'hop--live' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  return (
    <svg viewBox="0 0 120 120" className={classes} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {state === 'levelup' ? <circle className="hop__ring" cx="60" cy="60" r="44" /> : null}
      <HopFigure stage={evolution.stage} state={state} heat={heat} crown={crown} outfit={outfit} small={small} />
    </svg>
  );
}
