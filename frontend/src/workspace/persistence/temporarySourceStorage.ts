import { defaultBrowserTabSourceName } from '../item/sourceItem';
import type { SourceItem } from '../item/sourceItem';

const storagePrefix = 'maru:temporary-source:v1:';

export function loadTemporarySourceItems(): SourceItem[] {
  const sources: SourceItem[] = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(storagePrefix)) continue;

      try {
        const value = JSON.parse(localStorage.getItem(key) ?? 'null') as SourceItem | null;
        if (value?.kind === 'browser-tab' && typeof value.id === 'string' && typeof value.name === 'string'
          && key === storagePrefix + value.id
          && Number.isFinite(value.positionInWorkspace?.x) && Number.isFinite(value.positionInWorkspace?.y)) {
          const isOldDefaultName = value.name === '공유한 Chrome 탭' || value.name === 'Chrome 탭';
          const nameAsTitle = isOldDefaultName || value.name === defaultBrowserTabSourceName ? '' : value.name;
          const title = typeof value.title === 'string' ? value.title : nameAsTitle;
          sources.push({ ...value, name: defaultBrowserTabSourceName, title });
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
  localStorage.setItem(storagePrefix + source.id, JSON.stringify(source));
}

export function removeTemporarySourceItem(sourceId: string) {
  localStorage.removeItem(storagePrefix + sourceId);
}
