import type { ImageItem, ImageItemWithAsset } from '../item/imageItem';

const maximumImageBytes = 128 * 1024 * 1024;

function openImageStorage() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('maru:image-items', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('items', { keyPath: 'id' });
      request.result.createObjectStore('assets');
      request.result.createObjectStore('usage');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestResult<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function finishTransaction(transaction: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('저장을 완료하지 못했어요.'));
  });
}

export async function loadImageItems(): Promise<ImageItemWithAsset[]> {
  const database = await openImageStorage();
  try {
    const transaction = database.transaction(['items', 'assets']);
    const items = await requestResult<ImageItem[]>(transaction.objectStore('items').getAll());
    const assets = transaction.objectStore('assets');
    const entries = await Promise.all(items.map(async (item) => ({
      item,
      image: await requestResult<Blob | undefined>(assets.get(item.cover.assetId)),
    })));
    return entries.filter((entry): entry is ImageItemWithAsset => entry.image instanceof Blob)
      .sort((first, second) => first.item.order - second.item.order);
  } finally {
    database.close();
  }
}

export async function saveNewImageItem(item: ImageItem, image: Blob) {
  const database = await openImageStorage();
  try {
    const transaction = database.transaction(['items', 'assets', 'usage'], 'readwrite');
    const done = finishTransaction(transaction);
    const usage = transaction.objectStore('usage');
    const request = usage.get('bytes');
    let exceedsLimit = false;
    request.onsuccess = () => {
      const bytes = (request.result ?? 0) + image.size;
      if (bytes > maximumImageBytes) {
        exceedsLimit = true;
        transaction.abort();
        return;
      }
      transaction.objectStore('items').add(item);
      transaction.objectStore('assets').add(image, item.cover.assetId);
      usage.put(bytes, 'bytes');
    };
    try {
      await done;
    } catch (error) {
      if (exceedsLimit) throw new DOMException('조각 저장 한도를 초과했어요.', 'QuotaExceededError');
      throw error;
    }
  } finally {
    database.close();
  }
}

export async function updateImageItem(item: ImageItem) {
  const database = await openImageStorage();
  try {
    const transaction = database.transaction('items', 'readwrite');
    const done = finishTransaction(transaction);
    const items = transaction.objectStore('items');
    const existing = items.getKey(item.id);
    existing.onsuccess = () => {
      if (existing.result !== undefined) items.put(item);
      else transaction.abort();
    };
    await done;
  } finally {
    database.close();
  }
}

export async function removeImageItem(item: ImageItem, image: Blob) {
  const database = await openImageStorage();
  try {
    const transaction = database.transaction(['items', 'assets', 'usage'], 'readwrite');
    const done = finishTransaction(transaction);
    const assets = transaction.objectStore('assets');
    const usage = transaction.objectStore('usage');
    const asset = assets.getKey(item.cover.assetId);
    asset.onsuccess = () => {
      if (asset.result === undefined) return;
      const bytes = usage.get('bytes');
      bytes.onsuccess = () => usage.put(Math.max(0, (bytes.result ?? 0) - image.size), 'bytes');
      assets.delete(item.cover.assetId);
      transaction.objectStore('items').delete(item.id);
    };
    await done;
  } finally {
    database.close();
  }
}
