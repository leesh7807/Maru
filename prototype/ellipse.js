// 닫힌 고리 전체를 품는 원이나 회전한 타원을 만든다.
function containingEllipse(points) {
  // 획의 각 구간에 길이만큼 가중치를 준다. 손이 느려 이벤트가 몰린 곳의 영향이 커지지 않는다.
  const segments = points.map((start, index) => {
    const end = points[(index + 1) % points.length];
    return {
      x: (start.x + end.x) / 2,
      y: (start.y + end.y) / 2,
      length: Math.hypot(end.x - start.x, end.y - start.y),
    };
  });
  const length = segments.reduce((sum, segment) => sum + segment.length, 0);
  const meanX = segments.reduce((sum, segment) => sum + segment.x * segment.length, 0) / length;
  const meanY = segments.reduce((sum, segment) => sum + segment.y * segment.length, 0) / length;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const segment of segments) {
    const x = segment.x - meanX;
    const y = segment.y - meanY;
    xx += x * x * segment.length;
    yy += y * y * segment.length;
    xy += x * y * segment.length;
  }

  // 획이 가장 길게 퍼진 축을 찾고, 그 방향으로 돌려서 반지름과 중심을 잰다.
  let angle = Math.atan2(2 * xy, xx - yy) / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rotated = points.map(({ x, y }) => ({ x: x * cos + y * sin, y: -x * sin + y * cos }));
  const box = pointBounds(rotated);
  const localX = (box.left + box.right) / 2;
  const localY = (box.top + box.bottom) / 2;
  const cx = localX * cos - localY * sin;
  const cy = localX * sin + localY * cos;
  let rx = (box.right - box.left) / 2;
  let ry = (box.bottom - box.top) / 2;
  if (Math.max(rx, ry) / Math.min(rx, ry) <= 1.2) {
    rx = ry = (rx + ry) / 2;
    angle = 0;
  }

  // 타원이 모든 꼭짓점을 품으면 꼭짓점을 잇는 선과 고리 안쪽도 함께 들어간다.
  const scale = points.reduce((largest, point) => Math.max(largest,
    ellipseRadius({ rx, ry, angle }, point.x - cx, point.y - cy)), 1);
  rx = rx * scale + 0.5;
  ry = ry * scale + 0.5;
  const halfWidth = Math.hypot(rx * Math.cos(angle), ry * Math.sin(angle));
  const halfHeight = Math.hypot(rx * Math.sin(angle), ry * Math.cos(angle));

  return {
    x: cx - halfWidth,
    y: cy - halfHeight,
    width: 2 * halfWidth,
    height: 2 * halfHeight,
    rx,
    ry,
    angle,
  };
}

function pointBounds(points) {
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

// 타원의 중심에서 본 점의 위치를 반지름 단위로 바꾼다. 윤곽선 위에서는 1이다.
function ellipseRadius({ rx, ry, angle }, x, y) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return Math.hypot((x * cos + y * sin) / rx, (-x * sin + y * cos) / ry);
}

function ellipseTransition(loop, mark) {
  const count = 64;
  const lengths = [0];
  let area = 0;
  for (let index = 0; index < loop.length; index += 1) {
    const a = loop[index];
    const b = loop[(index + 1) % loop.length];
    lengths.push(lengths.at(-1) + Math.hypot(b.x - a.x, b.y - a.y));
    area += a.x * b.y - a.y * b.x;
  }

  const center = { x: mark.x + mark.width / 2, y: mark.y + mark.height / 2 };
  const cos = Math.cos(mark.angle);
  const sin = Math.sin(mark.angle);
  const x = loop[0].x - center.x;
  const y = loop[0].y - center.y;
  const startAngle = Math.atan2((-x * sin + y * cos) / mark.ry, (x * cos + y * sin) / mark.rx);
  const direction = Math.sign(area);
  const from = [];
  const to = [];
  let segment = 0;
  // 두 윤곽을 같은 개수의 점으로 연결해, 점마다 조금씩 이동시킨다.
  for (let index = 0; index < count; index += 1) {
    const length = lengths.at(-1) * index / count;
    while (lengths[segment + 1] <= length) segment += 1;
    const fraction = (length - lengths[segment]) / (lengths[segment + 1] - lengths[segment]);
    from.push(interpolatePoint(loop[segment], loop[(segment + 1) % loop.length], fraction));

    const angle = startAngle + direction * index / count * Math.PI * 2;
    const localX = mark.rx * Math.cos(angle);
    const localY = mark.ry * Math.sin(angle);
    to.push({ x: center.x + localX * cos - localY * sin, y: center.y + localX * sin + localY * cos });
  }
  return { from, to };
}

function interpolatePoint(a, b, progress) {
  return { x: a.x + (b.x - a.x) * progress, y: a.y + (b.y - a.y) * progress };
}
