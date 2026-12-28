import type { CrownLevel } from '@/lib/crowns';
import { EVOLUTIONS, type HopState } from '@/lib/mascots';
import '@/app/mascot.css';

/* Hop, drawn as a boxwood-and-rosewood Staunton knight come alive, facing left like the piece on
   the board, in a 120-unit box, his felt base on y = 116. Every part is a named group so a state is a
   pose (a class on the svg) plus, where motion is allowed, an animation of that pose; the colours
   are classes in mascot.css. No hooks, so a server page and a client card draw the same. */

type HopSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const SMALL: HopSize[] = ['xs', 'sm'];

function Eye({ state }: { state: HopState }) {
  if (state === 'found' || state === 'crown' || state === 'levelup') {
    return <path className="hop-ink-line" d="M44.5 34.5 Q50 27.5 55.5 33.5" />;
  }
  if (state === 'wince') {
    return <path className="hop-ink-line" d="M45 30 L53 33.5 L45.5 37" />;
  }
  return (
    <g className="hop__eye">
      <ellipse className="hop-ink" cx="50" cy="33" rx="4.4" ry="5.8" transform="rotate(-12 50 33)" />
      <circle className="hop-glint" cx="48.4" cy="30.6" r="1.6" />
      <g className="hop__lid">
        <path className="hop-coat" d="M43 18 L58 18 L58 26.4 Q50 22.4 43 27.4 Z" />
        <path className="hop-ink-line hop-lash" d="M43.8 27 Q50 22.8 57 26" />
      </g>
    </g>
  );
}

/* The mane as carved strands, like the ridges cut into a Staunton knight's neck: tufts on the foal,
   the full run from the squire on. When the combo burns, the same strands catch fire. */
const STRANDS = [
  'M63 15 C69 5 82 6 85 17 C80 15 76 17 73 22 Z',
  'M71 21 C81 13 95 18 94 31 C89 27 84 29 81 33 Z',
  'M79 32 C90 27 102 35 99 48 C94 43 89 45 86 48 Z',
  'M84 46 C95 43 104 53 100 65 C95 60 91 62 88 64 Z',
  'M86 61 C96 61 102 71 97 81 C93 76 90 78 88 80 Z',
  'M86 76 C95 78 98 87 92 94 L86 92 Z',
];
const FOAL_STRANDS = [
  'M63 15 C67 6 78 5 82 13 C78 13 75 16 73 20 Z',
  'M71 20 C78 13 89 15 90 25 C86 23 82 25 80 29 Z',
  'M78 29 C86 25 95 30 94 40 C90 37 86 39 84 42 Z',
  'M83 41 C90 39 97 45 94 54 C91 51 88 53 86 55 Z',
];
const FLAMES = [
  'M62 16 C62 6 70 -1 79 -5 C76 1 78 6 83 9 C80 13 76 17 73 22 Z',
  'M72 22 C76 12 86 8 95 5 C91 11 92 17 96 21 C91 25 86 29 82 33 Z',
  'M80 34 C86 25 96 21 105 20 C100 26 100 32 103 37 C97 41 91 45 87 48 Z',
  'M85 48 C91 40 100 37 108 37 C103 43 103 50 105 55 C99 58 93 61 88 64 Z',
  'M87 63 C93 56 101 54 107 55 C103 61 102 67 103 72 C98 75 93 78 88 80 Z',
  'M86 78 C92 73 99 72 104 74 C100 79 98 86 97 90 L86 92 Z',
];
const GROOVES = ['M75 12 C78 13 80 15 81 17', 'M84 22 C88 24 90 27 91 29', 'M90 37 C94 40 96 43 97 46', 'M93 52 C97 55 98 59 98 62', 'M93 67 C96 70 96 74 95 78'];

function Mane({ stage, fire }: { stage: number; fire: string | null }) {
  if (fire === 'flame') {
    return (
      <g className="hop__mane hop__mane--flame">
        {FLAMES.map((d, i) => (
          <path key={`tongue${i}`} className="hop-flame hop__tongue" d={d} />
        ))}
        {FLAMES.map((d, i) => (
          <path key={`core${i}`} className="hop-flame-core hop__core" d={d} />
        ))}
      </g>
    );
  }
  return (
    <g className="hop__mane">
      {(stage === 0 ? FOAL_STRANDS : STRANDS).map((d, i) => (
        <path key={`strand${i}`} className="hop-shade hop__strand" d={d} />
      ))}
      {stage > 0 ? GROOVES.map((d, i) => <path key={`groove${i}`} className="hop-groove hop-detail" d={d} />) : null}
    </g>
  );
}

/** A four-pointed spark centred on (x, y). */
const spark = (x: number, y: number, r: number) => {
  const k = r * 0.3;
  return `M${x} ${y - r} L${x + k} ${y - k} L${x + r} ${y} L${x + k} ${y + k} L${x} ${y + r} L${x - k} ${y + k} L${x - r} ${y} L${x - k} ${y - k} Z`;
};

function Sparks() {
  return (
    <g className="hop__sparks">
      <path className="hop-spark" d={spark(102, 16, 8)} />
      <path className="hop-spark" d={spark(110, 48, 5.5)} />
      <path className="hop-spark" d={spark(86, -3, 4.5)} />
    </g>
  );
}

/** The squire's cloth and every stage after: felt from the club's own tables, trimmed in gold,
    draped over the base in two soft folds with a tassel at the front. */
function Blanket({ stage }: { stage: number }) {
  const chequer = stage >= 3;
  return (
    <g className="hop__blanket">
      <path
        className="hop-felt"
        d="M33 97.5 C37 90 66 86 91 91 C93 94 94 98 94.5 102 C94 106 89 109 82 108.5 C76 108 72 105 65 105.5 C58 106 55 110 48 110 C41 110 36 106.5 31.5 102.5 Z"
      />
      {chequer ? (
        <path
          className="hop-gold hop-detail"
          d="M42 95 h5.5 v5 h-5.5 Z M53 93.5 h5.5 v5 h-5.5 Z M64 92.5 h5.5 v5 h-5.5 Z M75 92.5 h5.5 v5 h-5.5 Z M47.5 100 h5.5 v5 h-5.5 Z M58.5 98.5 h5.5 v5 h-5.5 Z M69.5 97.5 h5.5 v5 h-5.5 Z M80.5 97.5 h5.5 v5 h-5.5 Z"
        />
      ) : (
        <path className="hop-felt-fold hop-detail" d="M52 93 C51.5 98 51 104 50 109.5 M71 90 C71.5 95.5 72 100.5 73 105.6" />
      )}
      <path className="hop-trim" d="M31.5 102.5 C36 106.5 41 110 48 110 C55 110 58 106 65 105.5 C72 105 76 108 82 108.5 C89 109 94 106 94.5 102" />
      <path className="hop-trim" d="M33 97.5 C37 90 66 86 91 91" />
      <path className="hop-trim hop-detail" d="M32.5 102 L30.5 109" />
      <circle className="hop-gold hop-detail" cx="30.3" cy="110.2" r="2" />
    </g>
  );
}

function Bridle() {
  return (
    <g className="hop__bridle hop-detail">
      <path className="hop-strap" d="M27 41 C32 44 38 50 41 58" />
      <path className="hop-strap" d="M41 50 C50 46 58 42 64 30" />
      <circle className="hop-gold" cx="41" cy="50" r="2.2" />
    </g>
  );
}

/** The armoured knight's chanfron: a shaped plate from the brow down the nose, cut round the eye,
    with a ridge, a gold edge and a boss on the forehead. */
function Chanfron() {
  return (
    <g className="hop__chanfron">
      <path
        className="hop-steel"
        d="M53 12 C45 12 38 15.5 33 21 C28.5 26 24.5 32 22.5 38 C25.5 41.5 30 43 34.5 42.5 L40.5 41.5 C41.5 37 42 32.5 43.5 28.5 C45 24 48.5 19.5 53.5 16.5 Z"
      />
      <path className="hop-steel-shade hop-detail" d="M48 14.5 C40.5 19 34 27.5 29.5 40" />
      <path className="hop-trim hop-trim--thin" d="M34.5 42.5 L40.5 41.5 C41.5 37 42 32.5 43.5 28.5 C45 24 48.5 19.5 53.5 16.5" />
      <circle className="hop-gold" cx="40" cy="22.5" r="2.4" />
      <circle className="hop-steel-dot hop-detail" cx="31" cy="36.5" r="1.1" />
    </g>
  );
}

/** The breastplate takes the boxwood chest's place, riveted and edged in gold. */
function Breastplate() {
  return (
    <g className="hop__peytral">
      <path className="hop-steel" d="M46 92.5 C38 86.5 34 79 35 71.5 C36 67.5 40 65.6 45.5 65.2 C43.5 73 44.5 83 54 92.5 Z" />
      <path className="hop-trim hop-detail" d="M45.5 65.2 C43.5 73 44.5 83 54 92.5" />
      <g className="hop-steel-dot hop-detail">
        <circle cx="40" cy="70" r="1.3" />
        <circle cx="40.5" cy="78" r="1.3" />
        <circle cx="43.5" cy="85.5" r="1.3" />
      </g>
    </g>
  );
}

function Plume() {
  return (
    <g className="hop__plume">
      <path className="hop-plume" d="M58 12 C56 2 62 -6 72 -8 C68 -3 69 1 72 3 C66 4 63 8 64 13 Z" />
      <path className="hop-plume hop-plume--back" d="M62 12 C64 3 72 -2 80 -1 C75 2 75 6 77 8 C71 8 67 10 66 14 Z" />
      <rect className="hop-gold" x="58.5" y="11" width="7" height="4" rx="1.5" />
    </g>
  );
}

function CrownOn({ className, level }: { className: string; level?: CrownLevel }) {
  return (
    <g className={className} data-level={level}>
      <g transform="translate(59 13) scale(1.2) translate(-59 -13)">
        <path className="hop-crown" d="M50 13 L48 1 L54.5 7 L59 -2 L63.5 7 L70 1 L68 13 Z" />
        <path className="hop-crown-band" d="M50 10.5 L68 10.5 L68 13 L50 13 Z" />
        <circle className="hop-jewel hop-detail" cx="59" cy="6.5" r="1.8" />
      </g>
    </g>
  );
}

function Banner() {
  return (
    <g className="hop__banner">
      <path className="hop-pole" d="M104 112 L104 16" />
      <circle className="hop-gold" cx="104" cy="14" r="3" />
      <g className="hop__flag">
        <path className="hop-felt" d="M105.5 19 L121 21 L114.5 30 L121 39 L105.5 38 Z" />
        <path className="hop-trim hop-detail" d="M105.5 19 L121 21 L114.5 30 L121 39 L105.5 38" />
        <path className="hop-gold hop-detail" d="M107.5 22.5 h3.5 v3.5 h-3.5 Z M111 26 h3.5 v3.5 h-3.5 Z M107.5 29.5 h3.5 v3.5 h-3.5 Z M111 33 h3.5 v3.5 h-3.5 Z" />
      </g>
    </g>
  );
}

function Zs() {
  return (
    <g className="hop__zs">
      <path className="hop-z" d="M24 15 h6 l-6 7 h6" />
      <path className="hop-z hop-z--small" d="M15 4 h4.5 l-4.5 5 h4.5" />
    </g>
  );
}

export default function Hop({
  stage = 0,
  state = 'idle',
  size = 'md',
  heat = 0,
  crown,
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
  /** A dark silhouette: an evolution the learner hasn't reached yet. */
  shadow?: boolean;
  /** He breathes, blinks and flickers: only where he is the subject, since every looping frame repaints. */
  live?: boolean;
  /** Spoken name; without one the drawing is decoration beside its own text. */
  label?: string;
  className?: string;
}) {
  const evolution = EVOLUTIONS[Math.max(0, Math.min(EVOLUTIONS.length - 1, stage))];
  const fire = heat >= 10 ? 'flame' : heat >= 5 ? 'ember' : heat >= 3 ? 'sparks' : null;
  const classes = [
    'hop',
    `hop--${size}`,
    `hop--${state}`,
    `hop--${evolution.id}`,
    SMALL.includes(size) ? 'hop--small' : '',
    fire ? `hop--${fire}` : '',
    shadow ? 'hop--shadow' : '',
    live ? 'hop--live' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');
  const s = evolution.stage;
  return (
    <svg viewBox="0 0 120 120" className={classes} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {state === 'levelup' ? <circle className="hop__ring" cx="60" cy="60" r="44" /> : null}
      <g className="hop__fig">
        {s >= 3 ? <Banner /> : null}
        <g className="hop__body">
          <path className="hop-felt" d="M23 112 L97 112 L97 115 C97 116 96 116.5 95 116.5 L25 116.5 C24 116.5 23 116 23 115 Z" />
          <path className="hop-coat" d="M22 113 C22 106 27 103 34 102 L86 102 C93 103 98 106 98 113 Z" />
          <path className="hop-shade" d="M30 103.5 C30 100 33 98 37 98 L83 98 C87 98 90 100 90 103.5 Z" />
          <path className="hop-coat" d="M36 98.5 C36 94 40 91 45 91 L79 91 C84 91 88 94 88 98.5 Z" />
        </g>
        <g className="hop__neck">
          <Mane stage={s} fire={fire} />
          <path className="hop-coat" d="M45 92 C38 86 34.5 79 35.5 72 C36.5 67 42 65.5 48 65 C53 64.5 56 62.5 58 58 L62 24 C76 22 87 36 89 52 C91 68 89 82 86 92 Z" />
          {s < 2 ? <path className="hop-cream hop__chest" d="M45 92 C38 86 34.5 79 35.5 72 C36.5 68 40 66 44.5 65.4 C42.5 73 43.5 84 52 92 Z" /> : null}
          {s >= 2 ? <Breastplate /> : null}
          <g className="hop__head">
            <path className="hop-shade hop__ear hop__ear--far" d="M67 17 C67 9 71 3.5 76.5 1.5 C78.5 7 77.5 14 73.5 20 Z" />
            <path className="hop-coat" d="M64 11 C53 10 44 15 38 22 C33 28 29 32 26 36 L44 60 C49 61 53 61 57 60.5 C69 59 79 51 80 38 C81 24 74 12 64 11 Z" />
            <path className="hop-shade hop-cheek hop-detail" d="M50 58.5 C60 57.5 68 52 70.5 44 C68 50 61 55 50 58.5 Z" />
            <path className="hop-cream" d="M31 34 C22 38 17 46 18.5 53 C20 60 27 64 35 63 C42 62 47 58 46 51 C45 43 39 36 31 34 Z" />
            <ellipse className="hop-ink hop__nostril" cx="24.5" cy="49" rx="1.9" ry="2.8" transform="rotate(20 24.5 49)" />
            {state === 'found' || state === 'crown' || state === 'levelup' || state === 'ready' ? (
              <path className="hop-ink-line hop-detail" d="M27 57.2 Q32 61.8 38 56.2" />
            ) : (
              <path className="hop-ink-line hop-detail" d="M27.5 58.4 Q32.5 60.2 37 57.6" />
            )}
            {s === 1 ? <Bridle /> : null}
            {s >= 2 ? <Chanfron /> : null}
            <Eye state={state} />
            <g className="hop__ear hop__ear--near">
              <path className="hop-coat" d="M57 18 C55 9.5 58.5 3.5 64 0.5 C68.5 5.5 70 12 67.5 19 Z" />
              <path className="hop-cream hop-detail" d="M60 15.5 C59.2 10 61 6 63.8 4 C66.4 7.4 67 11.4 65.6 16 Z" />
            </g>
            <path className="hop-shade hop__forelock" d="M62 13 C55 10 47 13 45 20 C49.5 18 53 19.5 55 23 C55.5 18.5 58 15 62 13 Z" />
            {s === 2 ? <Plume /> : null}
            {s >= 3 ? <CrownOn className="hop__crown" /> : null}
          </g>
        </g>
        {s >= 1 ? <Blanket stage={s} /> : null}
      </g>
      {fire ? <Sparks /> : null}
      {state === 'crown' ? <CrownOn className="hop__prize" level={crown} /> : null}
      {state === 'drowsy' ? <Zs /> : null}
    </svg>
  );
}
