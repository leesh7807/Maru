type WorkspacePoint = { x: number; y: number };

export const defaultBrowserTabSourceName = '브라우저 탭';

export type SourceRecord = {
  id: string;
  name: string;
  title?: string;
  kind: 'browser-tab';
  positionInWorkspace: WorkspacePoint;
};

export function createBrowserTabSourceRecord(
  sourceId: string,
  centerInWorkspace: WorkspacePoint,
  existingRecords: readonly SourceRecord[],
): SourceRecord {
  const positionInWorkspace = { ...centerInWorkspace };
  while (existingRecords.some(({ positionInWorkspace: position }) => (
    Math.abs(position.x - positionInWorkspace.x) < 170 && Math.abs(position.y - positionInWorkspace.y) < 48
  ))) {
    positionInWorkspace.y += 48;
  }

  return { id: sourceId, kind: 'browser-tab', name: defaultBrowserTabSourceName, positionInWorkspace };
}
