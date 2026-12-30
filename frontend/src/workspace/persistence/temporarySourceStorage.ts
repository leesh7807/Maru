import { defaultBrowserTabSourceName } from '../model/sourcePlacement';
import type { TemporarySourcePlacement } from '../model/sourcePlacement';

const storagePrefix = 'maru:temporary-source:v1:';

export function loadTemporarySourcePlacements(): TemporarySourcePlacement[] {
  const placements: TemporarySourcePlacement[] = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(storagePrefix)) continue;

      try {
        const value = JSON.parse(localStorage.getItem(key) ?? 'null') as TemporarySourcePlacement | null;
        if (value?.kind === 'browser-tab' && typeof value.id === 'string' && typeof value.name === 'string'
          && key === storagePrefix + value.id
          && Number.isFinite(value.positionInWorkspace?.x) && Number.isFinite(value.positionInWorkspace?.y)) {
          const isOldDefaultName = value.name === '공유한 Chrome 탭' || value.name === 'Chrome 탭';
          const nameAsTitle = isOldDefaultName || value.name === defaultBrowserTabSourceName ? '' : value.name;
          const title = typeof value.title === 'string' ? value.title : nameAsTitle;
          placements.push({ ...value, name: defaultBrowserTabSourceName, title });
        }
      } catch {
        // An unreadable record must not prevent the remaining sources from loading.
      }
    }
  } catch {
    // Browser storage may be unavailable for the current page.
  }
  return placements;
}

export function saveTemporarySourcePlacement(placement: TemporarySourcePlacement) {
  localStorage.setItem(storagePrefix + placement.id, JSON.stringify(placement));
}

export function removeTemporarySourcePlacement(sourceId: string) {
  localStorage.removeItem(storagePrefix + sourceId);
}
