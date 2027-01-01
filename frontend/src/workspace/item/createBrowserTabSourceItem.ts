import { defaultBrowserTabSourceName } from './model/item';
import type { SourceItem } from './model/item';

export function createBrowserTabSourceItem(
  sourceId: string,
  centerInWorkspace: SourceItem['placement'],
  existingSources: readonly SourceItem[],
): SourceItem {
  const placement = { ...centerInWorkspace };
  while (existingSources.some(({ placement: position }) => (
    Math.abs(position.x - placement.x) < 170 && Math.abs(position.y - placement.y) < 48
  ))) {
    placement.y += 48;
  }

  return { id: sourceId, kind: 'source', sourceKind: 'browser-tab', name: defaultBrowserTabSourceName, placement };
}
