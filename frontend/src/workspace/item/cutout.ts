import type { ImageOrigin, ItemImage, ItemPoint } from './imageItem';

export type CapturedCutout = {
  id: string;
  origin: ImageOrigin;
  image: ItemImage | null;
  isPlacing: boolean;
};

export function containsOutlinePoint(outline: readonly ItemPoint[], point: ItemPoint) {
  let inside = false;
  for (let index = 0, previous = outline.length - 1; index < outline.length; previous = index++) {
    const a = outline[index];
    const b = outline[previous];
    if ((a.y > point.y) !== (b.y > point.y) && point.x < a.x + (b.x - a.x) * (point.y - a.y) / (b.y - a.y)) {
      inside = !inside;
    }
  }
  return inside;
}

export function findCutoutAtPoint(cutouts: readonly CapturedCutout[], point: ItemPoint) {
  for (let index = cutouts.length - 1; index >= 0; index--) {
    const cutout = cutouts[index];
    if (containsOutlinePoint(cutout.origin.outline, point)) return cutout;
  }
}
