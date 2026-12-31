type WorkspacePoint = { x: number; y: number };

export const defaultBrowserTabSourceName = '브라우저 탭';

export type SourceItem = {
  id: string;
  name: string;
  title?: string;
  kind: 'browser-tab';
  positionInWorkspace: WorkspacePoint;
};
