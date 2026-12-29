import { HopFigure } from './Hop';

/** ChessLab's mark: Hop standing on a corner of the clubhouse board, two light squares and two dark. */
export default function HopMark() {
  return (
    <svg viewBox="0 0 64 64" className="hop-mark" aria-hidden="true">
      <rect className="hop-mark__light" width="64" height="64" />
      <rect className="hop-mark__dark" width="32" height="32" />
      <rect className="hop-mark__dark" x="32" y="32" width="32" height="32" />
      <g transform="translate(5 7) scale(.47)">
        <HopFigure rim={false} />
      </g>
    </svg>
  );
}
