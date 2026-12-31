type ViewPoint = { x: number; y: number };

export type WorkspaceView = {
  offsetInView: ViewPoint;
  scale: number;
};

export const initialWorkspaceView: WorkspaceView = {
  offsetInView: { x: 0, y: 0 },
  scale: 1,
};

const minimumScale = 0.25;
const maximumScale = 4;

export function toWorkspacePoint({ offsetInView, scale }: WorkspaceView, pointInView: ViewPoint) {
  return {
    x: (pointInView.x - offsetInView.x) / scale,
    y: (pointInView.y - offsetInView.y) / scale,
  };
}

export function toViewPoint({ offsetInView, scale }: WorkspaceView, pointInWorkspace: { x: number; y: number }) {
  return {
    x: offsetInView.x + pointInWorkspace.x * scale,
    y: offsetInView.y + pointInWorkspace.y * scale,
  };
}

export function moveViewBy(
  { offsetInView, scale }: WorkspaceView,
  deltaInView: ViewPoint,
): WorkspaceView {
  return {
    scale,
    offsetInView: {
      x: offsetInView.x + deltaInView.x,
      y: offsetInView.y + deltaInView.y,
    },
  };
}

export function zoomViewAtPoint(
  offsetAndScale: WorkspaceView,
  pointerInView: ViewPoint,
  scaleFactor: number,
): WorkspaceView {
  const { offsetInView, scale: previousScale } = offsetAndScale;
  const scale = Math.min(maximumScale, Math.max(minimumScale, previousScale * scaleFactor));
  if (scale === previousScale) return offsetAndScale;

  const scaleRatio = scale / previousScale;
  return {
    offsetInView: {
      x: pointerInView.x + (offsetInView.x - pointerInView.x) * scaleRatio,
      y: pointerInView.y + (offsetInView.y - pointerInView.y) * scaleRatio,
    },
    scale,
  };
}
