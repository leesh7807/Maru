type ViewPoint = { x: number; y: number };

export type WorkSurfaceOffsetAndScale = {
  offsetInView: ViewPoint;
  scale: number;
};

export const initialWorkSurfaceOffsetAndScale: WorkSurfaceOffsetAndScale = {
  offsetInView: { x: 0, y: 0 },
  scale: 1,
};

const minimumScale = 0.25;
const maximumScale = 4;

export function toWorkspacePoint({ offsetInView, scale }: WorkSurfaceOffsetAndScale, pointInView: ViewPoint) {
  return {
    x: (pointInView.x - offsetInView.x) / scale,
    y: (pointInView.y - offsetInView.y) / scale,
  };
}

export function toViewPoint({ offsetInView, scale }: WorkSurfaceOffsetAndScale, pointInWorkspace: { x: number; y: number }) {
  return {
    x: offsetInView.x + pointInWorkspace.x * scale,
    y: offsetInView.y + pointInWorkspace.y * scale,
  };
}

export function panWorkSurface(
  { offsetInView, scale }: WorkSurfaceOffsetAndScale,
  deltaInView: ViewPoint,
): WorkSurfaceOffsetAndScale {
  return {
    scale,
    offsetInView: {
      x: offsetInView.x + deltaInView.x,
      y: offsetInView.y + deltaInView.y,
    },
  };
}

export function zoomWorkSurfaceAtPoint(
  offsetAndScale: WorkSurfaceOffsetAndScale,
  pointerInView: ViewPoint,
  scaleFactor: number,
): WorkSurfaceOffsetAndScale {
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
