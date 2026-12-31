import type { LinePoint } from './smoothLine';

// Distances are relative to the shorter side of the drawable area.
const closingTolerance = 0.01;
const minimumLoopArea = 0.02 ** 2;

export function findClosedLineOutline(points: readonly LinePoint[]): LinePoint[] | null {
  if (points.length < 4) return null;

  // Take the first usable crossing and leave out any tails outside the loop.
  for (let end = 3; end < points.length; end += 1) {
    let firstCrossing: { outline: LinePoint[]; position: number } | undefined;
    for (let start = 0; start < end - 2; start += 1) {
      const crossing = segmentCrossing(points[end - 1], points[end], points[start], points[start + 1]);
      if (!crossing || (firstCrossing && crossing.position >= firstCrossing.position)) continue;

      const outline = [crossing.point, ...points.slice(start + 1, end)];
      if (loopArea(outline) >= minimumLoopArea) firstCrossing = { outline, position: crossing.position };
    }
    if (firstCrossing) return firstCrossing.outline;
  }

  const tip = points[points.length - 1];
  let closest = closingTolerance;
  let outline: LinePoint[] | null = null;
  for (let start = 0; start < points.length - 3; start += 1) {
    const point = closestOnSegment(tip, points[start], points[start + 1]);
    const gap = Math.hypot(point.x - tip.x, point.y - tip.y);
    if (gap > closest) continue;

    const candidate = [point, ...points.slice(start + 1)];
    if (loopArea(candidate) >= minimumLoopArea) {
      closest = gap;
      outline = candidate;
    }
  }
  return outline;
}

function segmentCrossing(a: LinePoint, b: LinePoint, c: LinePoint, d: LinePoint) {
  const ax = b.x - a.x;
  const ay = b.y - a.y;
  const bx = d.x - c.x;
  const by = d.y - c.y;
  const determinant = ax * by - ay * bx;
  if (Math.abs(determinant) < 1e-10) return null;

  const dx = c.x - a.x;
  const dy = c.y - a.y;
  const position = (dx * by - dy * bx) / determinant;
  const earlier = (dx * ay - dy * ax) / determinant;
  if (position < 0 || position > 1 || earlier < 0 || earlier > 1) return null;
  return { position, point: { x: a.x + position * ax, y: a.y + position * ay } };
}

function closestOnSegment(point: LinePoint, start: LinePoint, end: LinePoint) {
  const x = end.x - start.x;
  const y = end.y - start.y;
  const lengthSquared = x * x + y * y;
  if (lengthSquared === 0) return start;
  const position = Math.max(0, Math.min(1, ((point.x - start.x) * x + (point.y - start.y) * y) / lengthSquared));
  return { x: start.x + x * position, y: start.y + y * position };
}

function loopArea(points: readonly LinePoint[]) {
  const doubled = points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length];
    return sum + point.x * next.y - point.y * next.x;
  }, 0);
  return Math.abs(doubled) / 2;
}
