import { defaultBrowserTabSourceName } from '../model/sourceRecord';
import type { SourceRecord } from '../model/sourceRecord';

const storagePrefix = 'maru:temporary-source:v1:';

export function loadTemporarySourceRecords(): SourceRecord[] {
  const records: SourceRecord[] = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(storagePrefix)) continue;

      try {
        const value = JSON.parse(localStorage.getItem(key) ?? 'null') as SourceRecord | null;
        if (value?.kind === 'browser-tab' && typeof value.id === 'string' && typeof value.name === 'string'
          && key === storagePrefix + value.id
          && Number.isFinite(value.positionInWorkspace?.x) && Number.isFinite(value.positionInWorkspace?.y)) {
          const isOldDefaultName = value.name === '공유한 Chrome 탭' || value.name === 'Chrome 탭';
          const nameAsTitle = isOldDefaultName || value.name === defaultBrowserTabSourceName ? '' : value.name;
          const title = typeof value.title === 'string' ? value.title : nameAsTitle;
          records.push({ ...value, name: defaultBrowserTabSourceName, title });
        }
      } catch {
        // An unreadable record must not prevent the remaining sources from loading.
      }
    }
  } catch {
    // Browser storage may be unavailable for the current page.
  }
  return records;
}

export function saveTemporarySourceRecord(record: SourceRecord) {
  localStorage.setItem(storagePrefix + record.id, JSON.stringify(record));
}

export function removeTemporarySourceRecord(sourceId: string) {
  localStorage.removeItem(storagePrefix + sourceId);
}
