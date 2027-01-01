import { useEffect, useRef, useState } from 'react';
import { loadImageItems, removeImageItem, saveNewImageItem, updateImageItem } from './persistence/imageItemStorage';
import type { ImageItemWithAsset, ItemBounds } from './model/item';
import { createImageItem } from './createImageItem';
import type { NewImageItem } from './createImageItem';

export function useImageItems(onNotice: (message: string) => void) {
  const [imageItems, setImageItems] = useState<ImageItemWithAsset[]>([]);
  const [imagesLoaded, setImagesLoaded] = useState(false);
  const order = useRef(0);
  const busyImages = useRef(new Set<string>());
  const placementSaves = useRef(new Map<string, { saved: ImageItemWithAsset; pending: Promise<void> }>());

  useEffect(() => {
    let cancelled = false;
    void loadImageItems().then((entries) => {
      if (cancelled) return;
      order.current = entries[entries.length - 1]?.item.order ?? 0;
      setImageItems(entries);
      setImagesLoaded(true);
    }, (error: unknown) => {
      if (cancelled) return;
      onNotice('저장된 조각을 불러오지 못했어요.');
      console.warn('Could not load image items.', error);
    });
    return () => { cancelled = true; };
  }, [onNotice]);

  function reportStorageError(error: unknown) {
    onNotice(error instanceof DOMException && error.name === 'QuotaExceededError'
      ? '조각 저장 공간이 부족해요. 작업면의 조각을 선택하고 Delete로 지울 수 있어요.'
      : '조각을 브라우저에 저장하지 못했어요.');
    console.warn('Could not save image item.', error);
  }

  function showImageItem(entry: ImageItemWithAsset) {
    setImageItems((current) => [...current.filter(({ item }) => item.id !== entry.item.id), entry]
      .sort((first, second) => first.item.order - second.item.order));
  }

  function isImageBusy(id: string) {
    return busyImages.current.has(id);
  }

  async function addImageItem(placement: NewImageItem): Promise<boolean> {
    const { id, image } = placement;
    if (isImageBusy(id)) return false;
    if (!imagesLoaded) {
      onNotice('조각 저장 공간을 열지 못했어요.');
      return false;
    }
    const item = createImageItem(placement, ++order.current);
    busyImages.current.add(id);
    try {
      await saveNewImageItem(item, image.blob);
      showImageItem({ item, image: image.blob });
      onNotice('');
      return true;
    } catch (error) {
      reportStorageError(error);
      return false;
    } finally {
      busyImages.current.delete(id);
    }
  }

  function moveImageItem(entry: ImageItemWithAsset, placement: ItemBounds) {
    const { item, image } = entry;
    if (isImageBusy(item.id)) return;

    const moved = { item: { ...item, placement, order: ++order.current }, image };
    const save = placementSaves.current.get(item.id) ?? { saved: entry, pending: Promise.resolve() };
    showImageItem(moved);

    const pending = save.pending.then(async () => {
      try {
        await updateImageItem(moved.item);
        save.saved = moved;
        if (save.pending === pending) onNotice('');
      } catch (error) {
        if (save.pending !== pending) return;
        showImageItem(save.saved);
        reportStorageError(error);
      }
    });
    save.pending = pending;
    placementSaves.current.set(item.id, save);
  }

  async function deleteImageItem({ item, image }: ImageItemWithAsset): Promise<boolean> {
    if (isImageBusy(item.id)) return false;
    busyImages.current.add(item.id);
    try {
      await placementSaves.current.get(item.id)?.pending;
      await removeImageItem(item, image);
      placementSaves.current.delete(item.id);
      setImageItems((current) => current.filter((entry) => entry.item.id !== item.id));
      onNotice('');
      return true;
    } catch (error) {
      reportStorageError(error);
      return false;
    } finally {
      busyImages.current.delete(item.id);
    }
  }

  return { imageItems, isImageBusy, addImageItem, moveImageItem, deleteImageItem };
}
