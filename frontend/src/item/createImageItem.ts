import type { ClippedImage } from '../image';
import type { ImageItem, ImageOrigin, ItemBounds } from './model/item';

export type NewImageItem = {
  id: string;
  origin: ImageOrigin;
  image: ClippedImage;
  placement: ItemBounds;
};

export function createImageItem({ id, origin, image, placement }: NewImageItem, order: number): ImageItem {
  return {
    id,
    kind: 'image',
    name: '이미지 조각',
    placement,
    cover: { assetId: id, pixelWidth: image.pixelWidth, pixelHeight: image.pixelHeight },
    origin,
    order,
  };
}
