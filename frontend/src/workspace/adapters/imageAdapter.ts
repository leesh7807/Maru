import { clipImage, getOutlineBounds } from '../../image';
import type { ClipImageRequest, ImageBounds, ImagePoint } from '../../image';
import type { CapturedSelection } from '../model/selection';

type SelectionPixels<Origin> = Pick<ClipImageRequest, 'sourceBounds' | 'pixelsPerUnit'> & {
  source: CanvasImageSource | Promise<CanvasImageSource>;
  origin: Origin;
};

export function captureSelection<Origin>(
  outline: readonly ImagePoint[],
  readPixels: (bounds: ImageBounds) => SelectionPixels<Origin>,
): CapturedSelection<Origin> {
  const capturedAt = Date.now();
  const bounds = getOutlineBounds(outline);
  const { source, sourceBounds, pixelsPerUnit, origin } = readPixels(bounds);
  const clip = (pixels: CanvasImageSource) => clipImage({
    source: pixels, sourceBounds, outline, clipBounds: bounds, pixelsPerUnit,
  });
  const image = source instanceof Promise ? source.then(clip) : clip(source);
  return { origin, outline, bounds, capturedAt, image };
}
