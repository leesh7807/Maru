import { defaultBrowserTabSourceName } from '../model/item';
import type { ItemPoint, SourceItem } from '../model/item';

type TemporarySourceRecord = {
  id: string;
  kind: 'browser-tab';
  name: string;
  title?: string;
  positionInWorkspace: ItemPoint;
};

const storagePrefix = 'maru:temporary-source:v1:';

export function loadTemporarySourceItems(): SourceItem[] {
  const sources: SourceItem[] = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(storagePrefix)) continue;

      try {
        const value = JSON.parse(localStorage.getItem(key) ?? 'null') as TemporarySourceRecord | null;
        if (value?.kind === 'browser-tab' && typeof value.id === 'string' && typeof value.name === 'string'
          && key === storagePrefix + value.id
          && Number.isFinite(value.positionInWorkspace?.x) && Number.isFinite(value.positionInWorkspace?.y)) {
          const isOldDefaultName = value.name === '공유한 Chrome 탭' || value.name === 'Chrome 탭';
          const nameAsTitle = isOldDefaultName || value.name === defaultBrowserTabSourceName ? '' : value.name;
          const title = typeof value.title === 'string' ? value.title : nameAsTitle;
          sources.push({
            id: value.id, kind: 'source', sourceKind: value.kind, name: defaultBrowserTabSourceName,
            placement: value.positionInWorkspace, title,
          });
        }
      } catch {
        // An unreadable record must not prevent the remaining sources from loading.
      }
    }
  } catch {
    // Browser storage may be unavailable for the current page.
  }
  return sources;
}

export function saveTemporarySourceItem(source: SourceItem) {
  const record: TemporarySourceRecord = {
    id: source.id, kind: source.sourceKind, name: source.name, title: source.title, positionInWorkspace: source.placement,
  };
  localStorage.setItem(storagePrefix + source.id, JSON.stringify(record));
}

export function removeTemporarySourceItem(sourceId: string) {
  localStorage.removeItem(storagePrefix + sourceId);
}
