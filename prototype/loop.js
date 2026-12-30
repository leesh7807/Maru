const closingTolerance = 6;
const minimumLoopArea = 144;

// 먼저 생긴 고리를 꺼낸다. 고리 앞뒤에 이어 그린 부분은 발췌 범위에서 빠진다.
function closedLoop(points) {
  for (let end = 3; end < points.length; end += 1) {
    let firstCrossing;
    for (let start = 0; start < end - 2; start += 1) {
      const crossing = segmentCrossing(points[end - 1], points[end], points[start], points[start + 1]);
      if (!crossing || (firstCrossing && crossing.position >= firstCrossing.position)) continue;

      const loop = [crossing.point, ...points.slice(start + 1, end)];
      if (loopArea(loop) >= minimumLoopArea) firstCrossing = { loop, position: crossing.position };
    }
    if (firstCrossing) return firstCrossing.loop;
  }

  // 손을 뗀 점이 앞서 그린 선에 거의 닿으면 짧은 틈을 닫는다.
  const tip = points.at(-1);
  let closest = closingTolerance;
  let closed;
  for (let start = 0; start < points.length - 3; start += 1) {
    const point = closestOnSegment(tip, points[start], points[start + 1]);
    const gap = Math.hypot(point.x - tip.x, point.y - tip.y);
    if (gap > closest) continue;

    const loop = [point, ...points.slice(start + 1)];
    if (loopArea(loop) >= minimumLoopArea) {
      closest = gap;
      closed = loop;
    }
  }
  return closed;
}

function segmentCrossing(a, b, c, d) {
  const ax = b.x - a.x;
  const ay = b.y - a.y;
  const bx = d.x - c.x;
  const by = d.y - c.y;
  const determinant = ax * by - ay * bx;
  if (Math.abs(determinant) < 1e-8) return;

  const dx = c.x - a.x;
  const dy = c.y - a.y;
  const position = (dx * by - dy * bx) / determinant;
  const earlier = (dx * ay - dy * ax) / determinant;
  if (position < 0 || position > 1 || earlier < 0 || earlier > 1) return;
  return { position, point: { x: a.x + position * ax, y: a.y + position * ay } };
}

function closestOnSegment(point, a, b) {
  const x = b.x - a.x;
  const y = b.y - a.y;
  const lengthSquared = x * x + y * y;
  if (!lengthSquared) return a;
  const position = Math.max(0, Math.min(1, ((point.x - a.x) * x + (point.y - a.y) * y) / lengthSquared));
  return { x: a.x + x * position, y: a.y + y * position };
}

function loopArea(points) {
  const doubled = points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length];
    return sum + point.x * next.y - point.y * next.x;
  }, 0);
  return Math.abs(doubled) / 2;
}
