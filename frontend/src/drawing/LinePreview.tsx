import { useId } from 'react';
import type { CSSProperties } from 'react';
import type { LinePoint } from './lineSmoothing';
import './drawing.css';

type LinePreviewProps = {
  strokePoints: readonly LinePoint[];
  closedOutline: readonly LinePoint[] | null;
  canvasSize?: { width: number; height: number };
  style?: CSSProperties;
};

function midpointCoordinates(first: LinePoint, second: LinePoint) {
  return `${(first.x + second.x) / 2} ${(first.y + second.y) / 2}`;
}

function strokePath(points: readonly LinePoint[]) {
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

export function LinePreview({ strokePoints, closedOutline, canvasSize, style }: LinePreviewProps) {
  const clipId = useId();
  const linePath = strokePoints.length >= 2 ? strokePath(strokePoints) : null;
  if (!linePath && !closedOutline) return null;
  const size = canvasSize ? '100%' : 1;

  return (
    <svg
      className="drawing-preview"
      width={size}
      height={size}
      viewBox={canvasSize ? `0 0 ${canvasSize.width} ${canvasSize.height}` : undefined}
      overflow={canvasSize ? 'hidden' : 'visible'}
      pointerEvents="none"
      aria-hidden="true"
      style={style}
    >
      {canvasSize && (
        <defs>
          <clipPath id={clipId}>
            <rect width={canvasSize.width} height={canvasSize.height} />
          </clipPath>
        </defs>
      )}
      <g
        clipPath={canvasSize ? `url(#${clipId})` : undefined}
        fill="none"
        stroke="#655b53"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {closedOutline && (
          <path
            d={`M ${closedOutline.map(({ x, y }) => `${x} ${y}`).join(' L ')} Z`}
            strokeWidth="1"
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        )}
        {linePath && <path d={linePath} strokeWidth="1.7" vectorEffect="non-scaling-stroke" />}
      </g>
    </svg>
  );
}
