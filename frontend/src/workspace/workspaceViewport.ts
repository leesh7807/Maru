type ViewportPoint = { x: number; y: number };

export type WorkspaceViewport = {
  originInViewport: ViewportPoint;
  scale: number;
};

export const initialWorkspaceViewport: WorkspaceViewport = {
  originInViewport: { x: 0, y: 0 },
  scale: 1,
};

const minimumScale = 0.25;
const maximumScale = 4;

export function workspacePointAtViewportPoint(viewport: WorkspaceViewport, pointInViewport: ViewportPoint) {
  return {
    x: (pointInViewport.x - viewport.originInViewport.x) / viewport.scale,
    y: (pointInViewport.y - viewport.originInViewport.y) / viewport.scale,
  };
}

export function viewportPointAtWorkspacePoint(viewport: WorkspaceViewport, pointInWorkspace: ViewportPoint) {
  return {
    x: viewport.originInViewport.x + pointInWorkspace.x * viewport.scale,
    y: viewport.originInViewport.y + pointInWorkspace.y * viewport.scale,
  };
}

export function panWorkspaceViewport(viewport: WorkspaceViewport, deltaInViewport: ViewportPoint): WorkspaceViewport {
  return {
    ...viewport,
    originInViewport: {
      x: viewport.originInViewport.x + deltaInViewport.x,
      y: viewport.originInViewport.y + deltaInViewport.y,
    },
  };
}

export function zoomWorkspaceAtViewportPoint(
  viewport: WorkspaceViewport,
  pointerInViewport: ViewportPoint,
  scaleFactor: number,
): WorkspaceViewport {
  const scale = Math.min(maximumScale, Math.max(minimumScale, viewport.scale * scaleFactor));
  if (scale === viewport.scale) return viewport;

  const scaleRatio = scale / viewport.scale;
  return {
    originInViewport: {
      x: pointerInViewport.x + (viewport.originInViewport.x - pointerInViewport.x) * scaleRatio,
      y: pointerInViewport.y + (viewport.originInViewport.y - pointerInViewport.y) * scaleRatio,
    },
    scale,
  };
}
