type ViewPoint = { x: number; y: number };

export type CanvasOffsetAndScale = {
  offsetInView: ViewPoint;
  scale: number;
};

export const initialCanvasOffsetAndScale: CanvasOffsetAndScale = {
  offsetInView: { x: 0, y: 0 },
  scale: 1,
};

const minimumScale = 0.25;
const maximumScale = 4;

export function toWorkspacePoint({ offsetInView, scale }: CanvasOffsetAndScale, pointInView: ViewPoint) {
  return {
    x: (pointInView.x - offsetInView.x) / scale,
    y: (pointInView.y - offsetInView.y) / scale,
  };
}

export function toViewPoint({ offsetInView, scale }: CanvasOffsetAndScale, pointInWorkspace: { x: number; y: number }) {
  return {
    x: offsetInView.x + pointInWorkspace.x * scale,
    y: offsetInView.y + pointInWorkspace.y * scale,
  };
}

export function panCanvas(
  { offsetInView, scale }: CanvasOffsetAndScale,
  deltaInView: ViewPoint,
): CanvasOffsetAndScale {
  return {
    scale,
    offsetInView: {
      x: offsetInView.x + deltaInView.x,
      y: offsetInView.y + deltaInView.y,
    },
  };
}

export function zoomCanvasAtPoint(
  offsetAndScale: CanvasOffsetAndScale,
  pointerInView: ViewPoint,
  scaleFactor: number,
): CanvasOffsetAndScale {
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
