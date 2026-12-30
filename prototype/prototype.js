const board = document.querySelector('canvas');
const context = board.getContext('2d');
const status = document.querySelector('#status');
const photo = new Image();
const dragTolerance = 4;
const doubleClickDelay = 400;
const doubleClickDistance = 10;
const morphDuration = 150;
const slideDuration = 170;

let source;
let gesture;
let frame;
let lastRightClick;
let camera = { x: 0, y: 0 };
const drafts = [];
const pieces = [];
const links = [];

photo.onload = () => {
  fitCanvas();
  status.textContent = '사진 속 오렌지나 꽃에 원을 그려보세요.';
};
photo.onerror = () => { status.textContent = '예제 사진을 열지 못했어요.'; };
photo.src = 'sample.png';
window.addEventListener('resize', fitCanvas);
fitCanvas();

function fitCanvas() {
  const { clientWidth: width, clientHeight: height } = board;
  const pixelRatio = window.devicePixelRatio;
  board.width = width * pixelRatio;
  board.height = height * pixelRatio;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  if (photo.naturalWidth && !pieces.length && !drafts.length && !gesture) {
    const x = Math.min(84, width * 0.06);
    const y = Math.min(86, height * 0.15);
    const aspect = photo.naturalWidth / photo.naturalHeight;
    const photoWidth = Math.min(620, width * 0.5, (height - y) * 0.88 * aspect);
    source = { x, y, width: photoWidth, height: photoWidth / aspect };
  }
  render();
}

// 왼쪽은 선을 그리고 오른쪽은 원, 조각 또는 작업면을 잡는다.
board.addEventListener('pointerdown', (event) => {
  if (!source || gesture || (event.button !== 0 && event.button !== 2)) return;

  const screen = pointerPosition(event);
  const point = onCanvas(screen);
  if (event.button === 0) {
    lastRightClick = undefined;
    gesture = { kind: 'stroke', points: [point] };
  } else {
    const draft = draftAt(point);
    const piece = draft ? undefined : pieceAt(point);
    const origin = draft ? previewPosition(draft) : piece ?? camera;
    gesture = {
      kind: draft || piece ? 'drag' : 'pan',
      start: screen, origin, position: origin, draft, piece, moved: false,
    };
  }
  gesture.pointerId = event.pointerId;
  board.setPointerCapture(event.pointerId);
  updateCursor(screen);
});

board.addEventListener('pointermove', (event) => {
  const screen = pointerPosition(event);
  if (gesture?.pointerId === event.pointerId) {
    updateGesture(screen);
    render();
  }
  updateCursor(screen);
});

board.addEventListener('pointerup', (event) => {
  if (gesture?.pointerId !== event.pointerId) return;

  const screen = pointerPosition(event);
  updateGesture(screen);
  if (contains({ x: 0, y: 0, width: board.clientWidth, height: board.clientHeight }, screen)) {
    if (gesture.kind === 'stroke') finishStroke(gesture.points);
    else if (gesture.kind === 'drag' && gesture.moved) placePiece(gesture, onCanvas(screen));
    else if (!gesture.moved) finishRightClick(gesture, screen);
  } else {
    lastRightClick = undefined;
  }
  gesture = undefined;
  updateCursor(screen);
  render();
});

function cancelGesture(event) {
  if (gesture?.pointerId !== event.pointerId) return;
  gesture = undefined;
  lastRightClick = undefined;
  updateCursor(pointerPosition(event));
  render();
}

board.addEventListener('pointercancel', cancelGesture);
board.addEventListener('lostpointercapture', cancelGesture);
board.addEventListener('contextmenu', (event) => event.preventDefault());

function finishRightClick({ draft, piece }, screen) {
  const target = draft ?? piece;
  const point = onCanvas(screen);
  const previous = lastRightClick;
  lastRightClick = undefined;
  if (!target || target !== (draftAt(point) ?? pieceAt(point))) return;

  // 브라우저의 dblclick은 왼쪽 버튼용이라 오른쪽 버튼을 놓은 시각을 직접 비교한다.
  const time = performance.now();
  if (previous?.target === target && time - previous.time <= doubleClickDelay
      && distance(previous.screen, screen) <= doubleClickDistance) {
    if (draft) {
      drafts.splice(drafts.indexOf(draft), 1);
      status.textContent = '고른 원을 지웠어요.';
    } else {
      deletePiece(piece);
    }
  } else {
    lastRightClick = { target, screen, time };
  }
}

function updateGesture(screen) {
  if (gesture.kind === 'stroke') {
    const point = onCanvas(screen);
    if (distance(gesture.points.at(-1), point) >= 1) gesture.points.push(point);
    return;
  }
  if (!gesture.moved && distance(gesture.start, screen) < dragTolerance) return;
  lastRightClick = undefined;
  gesture.moved = true;
  gesture.position = {
    x: gesture.origin.x + screen.x - gesture.start.x,
    y: gesture.origin.y + screen.y - gesture.start.y,
  };
  if (gesture.kind === 'pan') camera = gesture.position;
}

function updateCursor(screen) {
  const point = onCanvas(screen);
  const canGrab = source && (draftAt(point) || pieceAt(point));
  board.style.cursor = gesture && gesture.kind !== 'stroke' ? 'grabbing'
    : !gesture && canGrab ? 'grab' : 'crosshair';
}

// 확정 — 배치 전에는 표식만 있고, 사진 밖에 내려놓으면 이미지와 배치가 생긴다.
function finishStroke(points) {
  if (points.length < 2) return;

  const loop = closedLoop(points);
  if (!loop) {
    linkPieces(points);
    return;
  }
  if (!loop.every((point) => contains(source, point))) {
    status.textContent = '조각을 꺼낼 부분은 사진 안에서 고리로 둘러싸 보세요.';
    return;
  }
  const mark = containingEllipse(loop);
  const destination = previewDestination(mark);
  drafts.push({ mark, destination, motion: ellipseTransition(loop, mark), started: performance.now() });
  status.textContent = '원 안에서 오른쪽 버튼을 눌러 사진 밖으로 끌어보세요.';
}

function cropPhoto(mark) {
  const { x, y, width, height } = mark;
  const image = document.createElement('canvas');
  const pixelRatio = window.devicePixelRatio;
  image.width = Math.ceil(width * pixelRatio);
  image.height = Math.ceil(height * pixelRatio);
  const crop = image.getContext('2d');
  crop.scale(image.width / width, image.height / height);
  traceEllipse(crop, mark, { x: 0, y: 0 });
  crop.clip();
  crop.drawImage(photo, source.x - x, source.y - y, source.width, source.height);

  return image;
}

function placePiece(drag, point) {
  if (drag.draft && contains(source, point)) {
    status.textContent = '사진 밖에 내려놓으면 조각이 생겨요.';
    return;
  }

  if (drag.piece) {
    Object.assign(drag.piece, drag.position);
    pieces.splice(pieces.indexOf(drag.piece), 1);
    pieces.push(drag.piece);
  } else {
    const { mark } = drag.draft;
    mark.image = cropPhoto(mark);
    drafts.splice(drafts.indexOf(drag.draft), 1);
    pieces.push({ ...drag.position, mark });
  }
  if (drafts.length) {
    status.textContent = '남은 원도 오른쪽 버튼으로 잡아 꺼낼 수 있어요.';
    return;
  }
  status.textContent = pieces.length < 2
    ? '다른 부분도 원으로 골라 두 번째 조각을 놓아보세요.'
    : '열린 선을 두 조각에 닿게 그어보세요.';
}

function deletePiece(piece) {
  pieces.splice(pieces.indexOf(piece), 1);
  for (let index = links.length - 1; index >= 0; index -= 1) {
    if (links[index].includes(piece)) links.splice(index, 1);
  }
  status.textContent = '조각을 지웠어요.';
}

function linkPieces(points) {
  if (points.length < 2) return;

  // 포인터 이벤트 사이도 살펴봐서, 빠르게 그은 선이 조각을 건너뛰지 않게 한다.
  const touched = new Set();
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const steps = Math.ceil(distance(start, end) / 4);
    for (let step = 0; step <= steps; step += 1) {
      const fraction = step / steps;
      const piece = pieceAt({
        x: start.x + (end.x - start.x) * fraction,
        y: start.y + (end.y - start.y) * fraction,
      });
      if (piece) touched.add(piece);
    }
  }

  const targets = [...touched];
  for (let index = 1; index < targets.length; index += 1) {
    const a = targets[index - 1];
    const b = targets[index];
    if (!links.some((link) => link.includes(a) && link.includes(b))) links.push([a, b]);
  }
  status.textContent = targets.length > 1
    ? '조각을 이어 놓았어요. 조각을 옮기면 연결도 따라가요.'
    : '사진에선 고리를 닫고, 조각을 이을 땐 열린 선을 두 조각에 닿게 그어보세요.';
}

// 겹치는 원이 있으면 출처 좌표는 그대로 두고 미리보기 자리만 찾는다.
function previewDestination(mark) {
  const occupied = [
    ...drafts.map((draft) => boundsAt(draft.mark, draft.destination)),
    ...pieces.map((piece) => boundsAt(piece.mark, piece)),
  ];
  const gap = 8;
  const origin = { x: mark.x, y: mark.y };
  if (!occupied.some((box) => overlaps(mark, box, gap))) return origin;

  const left = -camera.x;
  const top = -camera.y;
  const right = left + board.clientWidth;
  const bottom = top + board.clientHeight;
  const xs = [origin.x, left + gap, right - gap - mark.width];
  const ys = [origin.y, top + gap, bottom - gap - mark.height];
  for (const box of occupied) {
    xs.push(box.x - mark.width - gap, box.x + box.width + gap);
    ys.push(box.y - mark.height - gap, box.y + box.height + gap);
  }

  let visible;
  let nearest;
  for (const x of xs) {
    for (const y of ys) {
      const position = { x, y };
      const candidate = boundsAt(mark, position);
      if (occupied.some((box) => overlaps(candidate, box, gap))) continue;
      const offset = distance(position, origin);
      if (!nearest || offset < nearest.offset) nearest = { position, offset };
      const onScreen = x >= left && y >= top && x + mark.width <= right && y + mark.height <= bottom;
      if (onScreen && (!visible || offset < visible.offset)) visible = { position, offset };
    }
  }
  return visible?.position ?? nearest?.position ?? origin;
}

// 그리기 — 저장된 배치와 지금 잡고 있는 조각을 같은 화면에 보여준다.
function render(now = performance.now()) {
  context.clearRect(0, 0, board.clientWidth, board.clientHeight);
  if (!source) return;

  board.style.backgroundPosition = `${camera.x}px ${camera.y}px`;
  context.save();
  context.translate(camera.x, camera.y);
  const drag = gesture?.kind === 'drag' && gesture.moved ? gesture : undefined;
  const drawing = gesture?.points;
  let ink;
  if (drawing?.length > 1) {
    const { left, right, top, bottom } = pointBounds(drawing);
    ink = { x: left, y: top, width: right - left, height: bottom - top };
  }
  for (const [a, b] of links) {
    stroke([center(a), center(b)], '#517967', 2.5);
  }

  context.fillStyle = '#53685c';
  context.font = '13px system-ui, sans-serif';
  context.fillText('예제 사진', source.x, source.y - 10);
  context.drawImage(photo, source.x, source.y, source.width, source.height);
  for (const piece of pieces) {
    if (piece !== drag?.piece) {
      context.globalAlpha = opacity(piece.mark, piece);
      drawPiece(piece, piece.mark);
    }
  }
  for (const draft of drafts) {
    if (draft === drag?.draft) continue;
    const position = previewPosition(draft, now);
    context.globalAlpha = opacity(draft.mark, position);
    drawDraft(draft, position, now);
  }
  context.globalAlpha = 1;
  if (drag) drawPiece(drag.position, drag.piece?.mark ?? drag.draft.mark);
  if (drawing) drawInk(drawing);
  context.restore();

  if (frame === undefined && drafts.some((draft) => draft.motion)) {
    frame = requestAnimationFrame((time) => {
      frame = undefined;
      render(time);
    });
  }

  function opacity(mark, position) {
    return ink && overlaps(ink, boundsAt(mark, position), 3) ? 0.35 : 1;
  }

  function center(piece) {
    const origin = piece === drag?.piece ? drag.position : piece;
    return { x: origin.x + piece.mark.width / 2, y: origin.y + piece.mark.height / 2 };
  }
}

function previewPosition(draft, now = performance.now()) {
  if (!draft.motion) return draft.destination;
  const progress = Math.max(0, Math.min(1, (now - draft.started - morphDuration) / slideDuration));
  const eased = 1 - (1 - progress) ** 3;
  return interpolatePoint(draft.mark, draft.destination, eased);
}

function drawDraft(draft, position, now) {
  const elapsed = now - draft.started;
  if (draft.motion && elapsed < morphDuration) {
    const progress = Math.max(0, elapsed / morphDuration);
    const outline = draft.motion.from.map((point, index) =>
      interpolatePoint(point, draft.motion.to[index], progress));
    drawInk(outline, true);
    return;
  }
  if (elapsed >= morphDuration + slideDuration) draft.motion = undefined;
  drawPiece(position, draft.mark);
}

function drawPiece(position, mark) {
  context.save();
  if (mark.image) {
    context.shadowColor = '#262d2550';
    context.shadowBlur = 9;
    context.shadowOffsetY = 3;
    context.drawImage(mark.image, position.x, position.y, mark.width, mark.height);
  } else {
    traceEllipse(context, mark, position);
    context.clip();
    context.drawImage(photo, source.x + position.x - mark.x, source.y + position.y - mark.y,
      source.width, source.height);
  }
  context.restore();
  if (!mark.image) drawOutline(mark, position, ['#fffaf1', '#245e4b'], [4, 2]);
}

function traceEllipse(target, mark, position) {
  target.beginPath();
  target.ellipse(position.x + mark.width / 2, position.y + mark.height / 2,
    mark.rx, mark.ry, mark.angle, 0, Math.PI * 2);
}

function drawOutline(mark, position, colors, widths) {
  traceEllipse(context, mark, position);
  paintStroke(colors[0], widths[0]);
  paintStroke(colors[1], widths[1]);
}

function traceStroke([first, ...rest], closed = false) {
  context.beginPath();
  context.moveTo(first.x, first.y);
  for (const point of rest) context.lineTo(point.x, point.y);
  if (closed) context.closePath();
}

function stroke(points, color, width) {
  traceStroke(points);
  paintStroke(color, width);
}

function drawInk(points, closed) {
  traceStroke(points, closed);
  paintStroke('#fffaf1', 4.5);
  paintStroke('#245e4b', 2.5);
}

function paintStroke(color, width) {
  context.lineJoin = 'round';
  context.lineCap = 'round';
  context.lineWidth = width;
  context.strokeStyle = color;
  context.stroke();
}

function pointerPosition(event) {
  const bounds = board.getBoundingClientRect();
  return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
}

function onCanvas(screen) {
  return { x: screen.x - camera.x, y: screen.y - camera.y };
}

function boundsAt(mark, position) {
  return { x: position.x, y: position.y, width: mark.width, height: mark.height };
}

function overlaps(a, b, gap) {
  const rounding = 1e-6;
  return a.x < b.x + b.width + gap - rounding && a.x + a.width + gap > b.x + rounding
    && a.y < b.y + b.height + gap - rounding && a.y + a.height + gap > b.y + rounding;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function contains(rect, point) {
  return point.x >= rect.x && point.x <= rect.x + rect.width
    && point.y >= rect.y && point.y <= rect.y + rect.height;
}

function pieceAt(point) {
  return pieces.findLast((piece) => containsPhoto(piece.mark, piece, point));
}

function draftAt(point) {
  return drafts.findLast((draft) => containsPhoto(draft.mark, previewPosition(draft), point));
}

function containsPhoto(mark, position, point) {
  const x = point.x - position.x;
  const y = point.y - position.y;
  return contains(source, { x: mark.x + x, y: mark.y + y })
    && ellipseRadius(mark, x - mark.width / 2, y - mark.height / 2) <= 1;
}
