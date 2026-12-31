export type LinePoint = { x: number; y: number };

export type LineSmoothingOptions = {
  /** Time for the trailing line to cover half the remaining distance. Zero disables smoothing. */
  followHalfLifeInMilliseconds?: number;
};

export type LineBounds = Pick<DOMRectReadOnly, 'left' | 'top' | 'width' | 'height'>;

export type LineGeometry = {
  bounds: LineBounds;
  toContentPoint: (pointOnScreen: LinePoint) => LinePoint;
};

export type GetLineGeometry = (element: HTMLElement) => LineGeometry | null;

export type Line = readonly LinePoint[];

export type DrawingResult = {
  line: Line;
  outline: Line | null;
};
