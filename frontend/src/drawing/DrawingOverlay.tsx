import { useId } from 'react';
import type { CSSProperties } from 'react';
import type { LinePoint } from './model/line';
import './drawingOverlay.css';

type DrawingOverlayProps = {
  linePoints: readonly LinePoint[];
  outlines: readonly { id: string; points: readonly LinePoint[]; pending: boolean }[];
  highlightedOutlineId?: string;
  contentSize?: { width: number; height: number };
  style?: CSSProperties;
};

function midpointCoordinates(first: LinePoint, second: LinePoint) {
  return `${(first.x + second.x) / 2} ${(first.y + second.y) / 2}`;
}

function getLinePath(points: readonly LinePoint[]) {
  const [first, second] = points;
  const last = points[points.length - 1];
  let linePath = `M ${first.x} ${first.y} L ${midpointCoordinates(first, second)}`;
  for (let index = 1; index < points.length - 1; index++) {
    const point = points[index];
    const nextPoint = points[index + 1];
    linePath += ` Q ${point.x} ${point.y} ${midpointCoordinates(point, nextPoint)}`;
  }
  return `${linePath} L ${last.x} ${last.y}`;
}

export function DrawingOverlay({ linePoints, outlines, highlightedOutlineId, contentSize, style }: DrawingOverlayProps) {
  const clipId = useId();
  const linePath = linePoints.length >= 2 ? getLinePath(linePoints) : null;
  if (!linePath && outlines.length === 0) return null;
  const size = contentSize ? '100%' : 1;

  return (
    <svg
      className="line-preview"
      width={size}
      height={size}
      viewBox={contentSize ? `0 0 ${contentSize.width} ${contentSize.height}` : undefined}
      overflow={contentSize ? 'hidden' : 'visible'}
      pointerEvents="none"
      aria-hidden="true"
      style={style}
    >
      {contentSize && (
        <defs>
          <clipPath id={clipId}>
            <rect width={contentSize.width} height={contentSize.height} />
          </clipPath>
        </defs>
      )}
      <g
        clipPath={contentSize ? `url(#${clipId})` : undefined}
        fill="none"
        stroke="#655b53"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {outlines.map(({ id, points, pending }) => (
          <path
            key={id}
            data-pending={pending || undefined}
            d={`M ${points.map(({ x, y }) => `${x} ${y}`).join(' L ')} Z`}
            strokeWidth={id === highlightedOutlineId ? 1.5 : 1}
            fill={id === highlightedOutlineId ? '#655b5312' : 'none'}
            opacity={pending ? 0.55 : undefined}
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        ))}
        {linePath && <path d={linePath} strokeWidth="1.7" vectorEffect="non-scaling-stroke" />}
      </g>
    </svg>
  );
}
