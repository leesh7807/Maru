import type { ComponentProps, PointerEvent } from 'react';
import { DrawingOverlay, useDrawingTool } from '../../drawing';
import type { GetLineGeometry, Line } from '../../drawing';
import { clipImage, getOutlineBounds } from '../../image';
import type { ClippedImage, ImageBounds } from '../../image';

type DrawingPixels<Origin> = {
  source: CanvasImageSource | Promise<CanvasImageSource>;
  sourceBounds: ImageBounds;
  scale?: number;
  origin: Origin;
};

export type DrawingImage<Origin> = {
  origin: Origin;
  outline: Line;
  bounds: ImageBounds;
  capturedAt: number;
  image: Promise<ClippedImage>;
};

export function useDrawingAdapter<Origin>({ getGeometry, readPixels, onImage }: {
  getGeometry: GetLineGeometry;
  readPixels: (outline: Line) => DrawingPixels<Origin> | null;
  onImage: (result: DrawingImage<Origin>) => void;
}) {
  const tool = useDrawingTool(getGeometry);

  function finish(event: PointerEvent<HTMLElement>) {
    const result = tool.finishLine(event);
    if (!result?.outline) return;

    const { outline } = result;
    const capturedAt = Date.now();
    const pixels = readPixels(outline);
    if (!pixels) return;
    const bounds = getOutlineBounds(outline);
    const clip = (source: CanvasImageSource) => clipImage({
      source, sourceBounds: pixels.sourceBounds, outline, region: bounds, scale: pixels.scale,
    });
    const image = pixels.source instanceof Promise ? pixels.source.then(clip) : clip(pixels.source);
    onImage({ origin: pixels.origin, outline, bounds, capturedAt, image });
  }

  function renderOverlay(props: Omit<ComponentProps<typeof DrawingOverlay>, 'linePoints'>) {
    return <DrawingOverlay {...props} linePoints={tool.linePoints} />;
  }

  return {
    start: tool.startLine,
    extend: tool.extendLine,
    finish,
    cancel: tool.cancelLine,
    reset: tool.resetLine,
    isActive: tool.hasLineGesture,
    preventClickAfterLine: tool.preventClickAfterLine,
    renderOverlay,
  };
}
