import type { LinePoint } from './lineSmoothing';

function midpointCoordinates(first: LinePoint, second: LinePoint) {
  return `${(first.x + second.x) / 2} ${(first.y + second.y) / 2}`;
}

export function LinePreview({ pointsInWorkspace }: { pointsInWorkspace: readonly LinePoint[] }) {
  if (pointsInWorkspace.length < 2) return null;

  const [first, second] = pointsInWorkspace;
  const last = pointsInWorkspace[pointsInWorkspace.length - 1];
  let linePath = `M ${first.x} ${first.y} L ${midpointCoordinates(first, second)}`;
  for (let index = 1; index < pointsInWorkspace.length - 1; index++) {
    const point = pointsInWorkspace[index];
    const nextPoint = pointsInWorkspace[index + 1];
    linePath += ` Q ${point.x} ${point.y} ${midpointCoordinates(point, nextPoint)}`;
  }
  linePath += ` L ${last.x} ${last.y}`;

  return (
    <svg className="workspace-line-preview" width="1" height="1" overflow="visible" pointerEvents="none" aria-hidden="true">
      <path
        d={linePath}
        fill="none"
        stroke="#655b53"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
