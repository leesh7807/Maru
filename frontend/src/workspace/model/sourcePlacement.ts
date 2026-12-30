type WorkspacePoint = { x: number; y: number };

export type TemporarySourcePlacement = {
  id: string;
  name: string;
  kind: 'browser-tab';
  positionInWorkspace: WorkspacePoint;
};

export function placeBrowserTabSource(
  sourceId: string,
  centerInWorkspace: WorkspacePoint,
  existingPlacements: readonly TemporarySourcePlacement[],
): TemporarySourcePlacement {
  const positionInWorkspace = { ...centerInWorkspace };
  while (existingPlacements.some(({ positionInWorkspace: position }) => (
    Math.abs(position.x - positionInWorkspace.x) < 170 && Math.abs(position.y - positionInWorkspace.y) < 48
  ))) {
    positionInWorkspace.y += 48;
  }

  return { id: sourceId, kind: 'browser-tab', name: '공유한 Chrome 탭', positionInWorkspace };
}
