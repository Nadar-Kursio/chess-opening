'use client';

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { Verdict } from '@/lib/engineView';
import { pieceCode, pieceUrl } from '@/lib/pieces';
import type { Turn } from '@/lib/types';
import { usePieceSet } from './Appearance';
import { usePieceRaster } from './usePieceRaster';

/* An 8x8 grid of squares with pieces on it. It knows no chess: which moves exist is the packed
   `legal` string the build shipped for this position, and the board only reports what the hand
   did. Click a piece then a square, or drag it — both end in onMove. */

const FILES = 'abcdefgh';

export interface BoardArrow {
  from: string;
  to: string;
  /** `engine`: Stockfish's choice past the end of the course, never the course's own move. */
  kind: 'hint' | 'good' | 'bad' | 'engine';
}

export interface BoardFlash {
  sq: string;
  /** Where the move came from: it lights with `sq`. */
  from?: string;
  /** `fine`: a sound move, just not the one asked for. */
  kind: 'good' | 'bad' | 'fine' | 'hint';
  /** What the engine made of the move just tried here. */
  verdict?: Verdict | null;
  /** A move the position doesn't take: the piece goes there for a beat and comes home. */
  bounce?: boolean;
}

export interface BoardBadge {
  sq: string;
  glyph: string;
  /** `correct`: the move asked for; `fine`: sound, not the one asked for; `wrong`: neither, unscored. */
  mark: 'brilliant' | 'great' | 'inaccuracy' | 'blunder' | 'correct' | 'fine' | 'wrong';
}

interface Props {
  fen: string;
  orientation: Turn;
  last?: { from: string | null; to: string | null } | null;
  /** A move just taken back: its piece slides from `from` home to `to`, and `last` stays lit. */
  undo?: { from: string; to: string } | null;
  /** Fixed-width 4-char UCI records for the side to move. */
  legal?: string;
  /** Whose pieces the hand may pick up; null makes the board a picture. */
  movable?: Turn | null;
  onMove?: (from: string, to: string) => void;
  arrows?: BoardArrow[];
  flash?: BoardFlash | null;
  /** A move's mark, on the square it landed on. */
  badge?: BoardBadge | null;
  /** The side to move is in check: its king's square glows. */
  checkSide?: Turn | null;
  coordinates?: boolean;
  animate?: boolean;
  label?: string;
}

function squareName(index: number) {
  return FILES[index % 8] + (8 - Math.floor(index / 8));
}

const PIECE_NAME: Record<string, string> = {
  k: 'king',
  q: 'queen',
  r: 'rook',
  b: 'bishop',
  n: 'knight',
  p: 'pawn',
};

function targetsFrom(legal: string | undefined, from: string) {
  const out: string[] = [];
  if (!legal) return out;
  for (let i = 0; i < legal.length; i += 4) {
    if (legal.slice(i, i + 2) === from) out.push(legal.slice(i + 2, i + 4));
  }
  return out;
}

/** Grid column/row of a square as drawn, given which way the board faces. */
function cell(sq: string, orientation: Turn) {
  const file = FILES.indexOf(sq[0]);
  const rank = Number(sq[1]) - 1;
  return orientation === 'w' ? { col: file, row: 7 - rank } : { col: 7 - file, row: rank };
}

/** How long a bounced move stays on its square before the piece goes home. */
const BOUNCE_MS = 650;

export default function Board({
  fen,
  orientation,
  last,
  undo,
  legal,
  movable = null,
  onMove,
  arrows = [],
  flash,
  badge,
  checkSide,
  coordinates = true,
  animate = true,
  label,
}: Props) {
  const boardRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLImageElement>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ from: string; moved: boolean } | null>(null);
  const start = useRef({ x: 0, y: 0 });
  const [prevFen, setPrevFen] = useState(fen);
  // A piece fills 94% of its square (.piece).
  const raster = usePieceRaster(boardRef, 0.94 / 8);
  const pieceSet = usePieceSet();
  /** Each new flash replays its animation. */
  const [beat, setBeat] = useState({ flash, n: 0 });
  const [bounce, setBounce] = useState<{ from: string; to: string; back: boolean; n: number } | null>(null);
  /** The square a dragged piece was dropped on: it is already there, so it lands without sliding. */
  const dropped = useRef<string | null>(null);
  const [dropSq, setDropSq] = useState<string | null>(null);
  const seen = useRef(new WeakSet<BoardFlash>());

  // A new position clears any half-made move.
  if (prevFen !== fen) {
    setPrevFen(fen);
    setSelected(null);
    setDrag(null);
    setBounce(null);
    setDropSq(dropped.current);
    dropped.current = null;
  }
  if (beat.flash !== flash) setBeat({ flash, n: beat.n + 1 });

  // A wrong move shakes the board; a move the position doesn't take is played out and taken back.
  // Each flash does this once, so looking back over the moves and returning doesn't repeat it.
  useEffect(() => {
    if (!flash || seen.current.has(flash)) return;
    seen.current.add(flash);
    const frame = boardRef.current?.parentElement;
    if (flash.kind === 'bad' && frame) {
      frame.classList.remove('board-frame--shake');
      void frame.offsetWidth;
      frame.classList.add('board-frame--shake');
    }
    if (!flash.bounce || !flash.from) return;
    const piece = at(flash.from).toLowerCase();
    // A castling king would leave its rook behind: the arrow shows that move instead.
    if (!piece || (piece === 'k' && Math.abs(FILES.indexOf(flash.from[0]) - FILES.indexOf(flash.sq[0])) > 1)) return;
    const n = beat.n;
    setBounce({ from: flash.from, to: flash.sq, back: false, n });
    const home = setTimeout(() => setBounce((b) => (b?.n === n ? { ...b, back: true } : b)), BOUNCE_MS);
    const gone = setTimeout(() => setBounce((b) => (b?.n === n ? null : b)), BOUNCE_MS * 2);
    return () => {
      clearTimeout(home);
      clearTimeout(gone);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flash]);

  const at = (sq: string) => {
    const ch = fen[(8 - Number(sq[1])) * 8 + FILES.indexOf(sq[0])];
    return ch === '.' ? '' : ch;
  };
  const isMine = (sq: string) => {
    const ch = at(sq);
    return !!ch && !!movable && (ch === ch.toUpperCase() ? 'w' : 'b') === movable;
  };
  const targets = selected ? targetsFrom(legal, selected) : [];

  /* Castling can be entered king-onto-rook as well as king two squares; the data records the
     king's two-square move. */
  const normalise = (from: string, to: string) => {
    const piece = at(from);
    const target = at(to);
    if (piece.toLowerCase() === 'k' && target.toLowerCase() === 'r' && isMine(to)) {
      return to[0] === 'h' ? 'g' + from[1] : 'c' + from[1];
    }
    return to;
  };

  const tryMove = (from: string, to: string) => {
    const dest = normalise(from, to);
    setSelected(null);
    if (targetsFrom(legal, from).includes(dest)) onMove?.(from, dest);
  };


  const squareAt = (x: number, y: number) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const col = Math.floor(((x - rect.left) / rect.width) * 8);
    const row = Math.floor(((y - rect.top) / rect.height) * 8);
    if (col < 0 || col > 7 || row < 0 || row > 7) return null;
    const file = orientation === 'w' ? col : 7 - col;
    const rank = orientation === 'w' ? 7 - row : row;
    return FILES[file] + (rank + 1);
  };

  const moveGhost = (x: number, y: number) => {
    const ghost = ghostRef.current;
    const rect = boardRef.current?.getBoundingClientRect();
    if (!ghost || !rect) return;
    const size = rect.width / 8;
    ghost.style.width = `${size}px`;
    ghost.style.height = `${size}px`;
    ghost.style.transform = `translate(${x - size / 2}px, ${y - size / 2}px)`;
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!movable || e.button !== 0) return;
    dropped.current = null;
    const sq = squareAt(e.clientX, e.clientY);
    if (!sq) return;
    if (selected && sq !== selected && (!isMine(sq) || targets.includes(normalise(selected, sq)))) {
      tryMove(selected, sq);
      return;
    }
    if (!isMine(sq)) {
      setSelected(null);
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY };
    setSelected(sq);
    setDrag({ from: sq, moved: false });
    moveGhost(e.clientX, e.clientY);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    moveGhost(e.clientX, e.clientY);
    if (!drag.moved && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 6) {
      setDrag({ ...drag, moved: true });
    }
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const sq = squareAt(e.clientX, e.clientY);
    const { from, moved } = drag;
    setDrag(null);
    // A press and release on the same square is a click: the piece stays picked up.
    if (moved && sq && sq !== from) {
      dropped.current = normalise(from, sq);
      tryMove(from, sq);
    }
  };

  const squares = [];
  for (let i = 0; i < 64; i++) {
    const sq = squareName(i);
    const { col, row } = cell(sq, orientation);
    const ch = fen[i] === '.' ? '' : fen[i];
    // a1 is dark: file index 0 plus rank 1 is odd.
    const light = (FILES.indexOf(sq[0]) + Number(sq[1])) % 2 === 0;
    const cls = ['sq', light ? 'sq--light' : 'sq--dark'];
    if (last && (sq === last.from || sq === last.to)) cls.push('sq--last');
    if (sq === selected) cls.push('sq--picked');
    if (checkSide && ch && ch.toLowerCase() === 'k' && (ch === 'K' ? 'w' : 'b') === checkSide) {
      cls.push('sq--check');
    }
    const lit = !!flash && (flash.sq === sq || flash.from === sq);
    const isTarget = targets.includes(sq);
    // A bounced move draws the hand's piece on the square it went to, then home again.
    const shown = bounce && !bounce.back ? (sq === bounce.to ? at(bounce.from) : sq === bounce.from ? '' : ch) : ch;
    const bounced = bounce && (bounce.back ? sq === bounce.from : sq === bounce.to);
    const origin = bounced
      ? bounce.back
        ? bounce.to
        : bounce.from
      : undo
        ? undo.to === sq
          ? undo.from
          : null
        : last?.to === sq
          ? last.from
          : null;
    const isDrop = !bounced && !undo && last?.to === sq && dropSq === sq;
    const arriving = animate && !!origin && !isDrop;
    const landing = animate && (arriving || isDrop);
    let slide;
    if (arriving && origin) {
      const from = cell(origin, orientation);
      slide = {
        '--dx': `${(from.col - col) * 100}%`,
        '--dy': `${(from.row - row) * 100}%`,
      } as React.CSSProperties;
    }
    squares.push(
      <div
        key={sq}
        className={cls.join(' ')}
        style={{ gridColumn: col + 1, gridRow: row + 1 }}
        data-sq={sq}
      >
        {coordinates && row === 7 ? <span className="coord coord--file">{sq[0]}</span> : null}
        {coordinates && col === 0 ? <span className="coord coord--rank">{sq[1]}</span> : null}
        {lit ? <span key={beat.n} className={`sq__flash sq__flash--${flash.kind}`} /> : null}
        {shown ? (
          <img
            // Remounting on each new position replays the slide from the origin square.
            key={bounced ? `bounce-${bounce.n}-${bounce.back}` : landing ? `${fen}-${sq}` : sq}
            src={pieceUrl(pieceCode(shown), raster, pieceSet)}
            alt=""
            draggable={false}
            className={`piece${arriving ? ' piece--arriving' : isDrop && animate ? ' piece--dropped' : ''}${drag?.moved && drag.from === sq ? ' piece--lifted' : ''}${isMine(sq) ? ' piece--mine' : ''}`}
            style={slide}
          />
        ) : null}
        {isTarget ? <span className={ch ? 'target target--capture' : 'target'} /> : null}
        {badge?.sq === sq ? (
          <span key={`${beat.n}-${badge.glyph}`} className={`mark-badge mark-badge--${badge.mark}`}>
            {badge.glyph}
          </span>
        ) : null}
      </div>,
    );
  }

  return (
    <div className="board-frame">
      <div
        ref={boardRef}
        className={`board${movable ? ' board--live' : ''}`}
        role="img"
        aria-label={label ?? describe(fen)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => setDrag(null)}
      >
        {squares}
        <Arrows arrows={arrows} orientation={orientation} />
      </div>
      <img
        ref={ghostRef}
        className={drag?.moved ? 'ghost' : 'ghost ghost--hidden'}
        src={pieceUrl(pieceCode((drag && at(drag.from)) || 'P'), raster, pieceSet)}
        alt=""
      />
    </div>
  );
}

function Arrows({ arrows, orientation }: { arrows: BoardArrow[]; orientation: Turn }) {
  if (!arrows.length) return null;
  const centre = (sq: string) => {
    const { col, row } = cell(sq, orientation);
    return { x: col * 12.5 + 6.25, y: row * 12.5 + 6.25 };
  };
  return (
    <svg className="arrows" viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        {(['hint', 'good', 'bad', 'engine'] as const).map((k) => (
          <marker key={k} id={`head-${k}`} markerWidth="4" markerHeight="4" refX="2.2" refY="2" orient="auto">
            <path d="M0,0 L4,2 L0,4 z" className={`arrow-head arrow-head--${k}`} />
          </marker>
        ))}
      </defs>
      {arrows.map((a, i) => {
        const f = centre(a.from);
        const t = centre(a.to);
        const len = Math.hypot(t.x - f.x, t.y - f.y);
        const trim = 3.4;
        const x2 = t.x - ((t.x - f.x) / len) * trim;
        const y2 = t.y - ((t.y - f.y) / len) * trim;
        return (
          <line
            key={i}
            x1={f.x}
            y1={f.y}
            x2={x2}
            y2={y2}
            className={`arrow arrow--${a.kind}`}
            markerEnd={`url(#head-${a.kind})`}
          />
        );
      })}
    </svg>
  );
}

/** A screen reader gets the pieces, not 64 squares. */
function describe(fen: string) {
  const parts: string[] = [];
  for (let i = 0; i < 64; i++) {
    const ch = fen[i];
    if (ch === '.') continue;
    parts.push(`${ch === ch.toUpperCase() ? 'white' : 'black'} ${PIECE_NAME[ch.toLowerCase()]} ${squareName(i)}`);
  }
  return `Chess board: ${parts.join(', ')}`;
}
