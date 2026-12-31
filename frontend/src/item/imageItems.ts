import { useEffect, useRef, useState } from 'react';
import { loadImageItems, removeImageItem, saveNewImageItem, updateImageItem } from './persistence/imageItemStorage';
import type { ImageItemWithAsset, ItemBounds } from './model/item';
import { createImageItem } from './createImageItem';
import type { NewImageItem } from './createImageItem';

export function useImageItems(onNotice: (message: string) => void) {
  const [imageItems, setImageItems] = useState<ImageItemWithAsset[]>([]);
  const [imagesLoaded, setImagesLoaded] = useState(false);
  const order = useRef(0);
  const savingItems = useRef(new Set<string>());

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

  function isSavingImage(id: string) {
    return savingItems.current.has(id);
  }

  async function addImageItem(placement: NewImageItem): Promise<boolean> {
    const { id, image } = placement;
    if (isSavingImage(id)) return false;
    if (!imagesLoaded) {
      onNotice('조각 저장 공간을 열지 못했어요.');
      return false;
    }
    const item = createImageItem(placement, ++order.current);
    savingItems.current.add(id);
    try {
      await saveNewImageItem(item, image.blob);
      setImageItems((current) => [...current, { item, image: image.blob }]);
      onNotice('');
      return true;
    } catch (error) {
      reportStorageError(error);
      return false;
    } finally {
      savingItems.current.delete(id);
    }
  }

  async function moveImageItem({ item, image }: ImageItemWithAsset, placement: ItemBounds) {
    if (isSavingImage(item.id)) return;
    const moved = { ...item, placement, order: ++order.current };
    savingItems.current.add(item.id);
    try {
      await updateImageItem(moved);
      setImageItems((current) => [...current.filter((entry) => entry.item.id !== item.id), { item: moved, image }]);
      onNotice('');
    } catch (error) {
      reportStorageError(error);
    } finally {
      savingItems.current.delete(item.id);
    }
  }

  async function deleteImageItem({ item, image }: ImageItemWithAsset): Promise<boolean> {
    if (isSavingImage(item.id)) return false;
    savingItems.current.add(item.id);
    try {
      await removeImageItem(item, image);
      setImageItems((current) => current.filter((entry) => entry.item.id !== item.id));
      onNotice('');
      return true;
    } catch (error) {
      reportStorageError(error);
      return false;
    } finally {
      savingItems.current.delete(item.id);
    }
  }

  return { imageItems, isSavingImage, addImageItem, moveImageItem, deleteImageItem };
}
