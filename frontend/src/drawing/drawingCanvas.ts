import type { LinePoint } from './lineSmoothing';

export type DrawingBounds = Pick<DOMRectReadOnly, 'left' | 'top' | 'width' | 'height'>;

export type DrawingCanvasGeometry = {
  bounds: DrawingBounds;
  toCanvasPoint: (pointOnScreen: LinePoint) => LinePoint;
};

export type DrawingCanvas = {
  getGeometry: (element: HTMLElement) => DrawingCanvasGeometry | null;
};

export function containsDrawingPoint(bounds: DrawingBounds, { x, y }: LinePoint) {
  return x >= bounds.left && x <= bounds.left + bounds.width
    && y >= bounds.top && y <= bounds.top + bounds.height;
}

export function drawingPointAtScreenPoint(bounds: DrawingBounds, { x, y }: LinePoint): LinePoint {
  const shortSide = Math.min(bounds.width, bounds.height);
  return { x: (x - bounds.left) / shortSide, y: (y - bounds.top) / shortSide };
}

export function screenPointAtDrawingPoint(bounds: DrawingBounds, { x, y }: LinePoint): LinePoint {
  const shortSide = Math.min(bounds.width, bounds.height);
  return { x: bounds.left + x * shortSide, y: bounds.top + y * shortSide };
}
