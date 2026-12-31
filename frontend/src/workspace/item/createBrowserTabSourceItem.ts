import { defaultBrowserTabSourceName } from './sourceItem';
import type { SourceItem } from './sourceItem';

export function createBrowserTabSourceItem(
  sourceId: string,
  centerInWorkspace: SourceItem['positionInWorkspace'],
  existingSources: readonly SourceItem[],
): SourceItem {
  const positionInWorkspace = { ...centerInWorkspace };
  while (existingSources.some(({ positionInWorkspace: position }) => (
    Math.abs(position.x - positionInWorkspace.x) < 170 && Math.abs(position.y - positionInWorkspace.y) < 48
  ))) {
    positionInWorkspace.y += 48;
  }

  return { id: sourceId, kind: 'browser-tab', name: defaultBrowserTabSourceName, positionInWorkspace };
}
