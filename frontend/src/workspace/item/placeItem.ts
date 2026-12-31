import type { ImageItem, ImageOrigin, ItemBounds, ItemImage } from './imageItem';

export type ImagePlacement = {
  id: string;
  origin: ImageOrigin;
  image: ItemImage;
  placement: ItemBounds;
};

export function placeImageItem({ id, origin, image, placement }: ImagePlacement, order: number): ImageItem {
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
