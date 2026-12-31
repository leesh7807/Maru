import type { LineBounds, LinePoint } from './model/line';

export function containsScreenPoint(bounds: LineBounds, { x, y }: LinePoint) {
  return x >= bounds.left && x <= bounds.left + bounds.width
    && y >= bounds.top && y <= bounds.top + bounds.height;
}

export function toNormalizedLinePoint(bounds: LineBounds, { x, y }: LinePoint): LinePoint {
  const shortSide = Math.min(bounds.width, bounds.height);
  return { x: (x - bounds.left) / shortSide, y: (y - bounds.top) / shortSide };
}

export function toScreenPoint(bounds: LineBounds, { x, y }: LinePoint): LinePoint {
  const shortSide = Math.min(bounds.width, bounds.height);
  return { x: bounds.left + x * shortSide, y: bounds.top + y * shortSide };
}
