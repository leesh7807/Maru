import type { ImagePoint } from '../image';
import type { ImageSelection } from './model/selection';

export function containsOutlinePoint(outline: readonly ImagePoint[], point: ImagePoint) {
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

export function findSelectionAtPoint(selections: readonly ImageSelection[], point: ImagePoint) {
  for (let index = selections.length - 1; index >= 0; index--) {
    const selection = selections[index];
    if (containsOutlinePoint(selection.origin.outline, point)) return selection;
  }
}
