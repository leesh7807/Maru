import { useState } from 'react';
import { containsPoint } from './captureRegion';
import type { ImageOrigin, ItemImage, ItemPoint } from './item/imageItem';

export type CapturedCutout = {
  id: string;
  origin: ImageOrigin;
  image: ItemImage | null;
  isPlacing: boolean;
};

export function findCutoutAtPoint(cutouts: readonly CapturedCutout[], point: ItemPoint) {
  for (let index = cutouts.length - 1; index >= 0; index--) {
    const cutout = cutouts[index];
    if (containsPoint(cutout.origin.outline, point)) return cutout;
  }
}

export function useCaptureItem(onError: (message: string) => void) {
  const [cutouts, setCutouts] = useState<CapturedCutout[]>([]);

  function discardCutout(id: string) {
    setCutouts((current) => current.filter((cutout) => cutout.id !== id));
  }

  function captureItem(origin: ImageOrigin, image: Promise<ItemImage>) {
    const id = crypto.randomUUID();
    setCutouts((current) => [...current, { id, origin, image: null, isPlacing: false }]);
    void image.then((captured) => {
      setCutouts((current) => current.map((cutout) => cutout.id === id ? { ...cutout, image: captured } : cutout));
    }, (error: unknown) => {
      discardCutout(id);
      onError('고른 부분을 이미지로 꺼내지 못했어요.');
      console.warn('Could not capture the outlined region.', error);
    });
  }

  function markCutoutPlacing(id: string, isPlacing: boolean) {
    setCutouts((current) => current.map((cutout) => cutout.id === id ? { ...cutout, isPlacing } : cutout));
  }

  function discardSourceCutouts(sourceId: string) {
    setCutouts((current) => current.filter(({ origin }) => origin.kind !== 'source' || origin.itemId !== sourceId));
  }

  return { cutouts, captureItem, markCutoutPlacing, discardCutout, discardSourceCutouts };
}
