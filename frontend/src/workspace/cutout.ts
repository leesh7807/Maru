import { useRef, useState } from 'react';
import { clipPixels, getOutlineBounds } from '../image';
import type { ClipPixelsRequest, ImageBounds, ImagePoint } from '../image';
import type { ImageSourceOrigin } from './item';
import type { CapturedCutout, PendingCutout } from './model/cutout';

type CutoutSource = Pick<ClipPixelsRequest, 'sourceBounds' | 'pixelsPerUnit'> & {
  source: CanvasImageSource | Promise<CanvasImageSource>;
  origin: ImageSourceOrigin;
};

export function captureCutout(
  outline: readonly ImagePoint[],
  readPixels: (bounds: ImageBounds) => CutoutSource,
): CapturedCutout {
  const capturedAt = Date.now();
  const bounds = getOutlineBounds(outline);
  const { source, sourceBounds, pixelsPerUnit, origin } = readPixels(bounds);
  async function clip(pixels: CanvasImageSource) {
    return clipPixels({ source: pixels, sourceBounds, outline, clipBounds: bounds, pixelsPerUnit });
  }
  // Draw a ready video frame immediately, before playback can advance.
  const pixels = source instanceof Promise ? source.then(clip) : clip(source);
  return { origin: { ...origin, outline, bounds, capturedAt }, pixels };
}

export function usePendingCutout(onNotice: (message: string) => void) {
  const active = useRef<PendingCutout | null>(null);
  const [current, setCurrent] = useState<PendingCutout | null>(null);

  function replace(next: PendingCutout | null) {
    active.current = next;
    setCurrent(next);
  }

  function discard(id?: string) {
    if (!active.current || (id !== undefined && active.current.id !== id)) return false;
    replace(null);
    return true;
  }

  function receive(captured: CapturedCutout) {
    const id = crypto.randomUUID();
    replace({ ...captured, id, isReady: false, isPlacing: false });
    void captured.pixels.then(() => {
      if (active.current?.id === id) replace({ ...active.current, isReady: true });
    }, (error: unknown) => {
      if (!discard(id)) return;
      onNotice('고른 부분을 이미지로 꺼내지 못했어요.');
      console.warn('Could not capture the outlined region.', error);
    });
  }

  function discardSource(sourceId: string) {
    const origin = active.current?.origin;
    if (origin?.kind === 'source' && origin.itemId === sourceId) discard();
  }

  function beginPlacement(id: string) {
    if (active.current?.id !== id || active.current.isPlacing) return false;
    replace({ ...active.current, isPlacing: true });
    return true;
  }

  function resumePlacement(id: string) {
    if (active.current?.id !== id) return;
    replace({ ...active.current, isPlacing: false });
  }

  return { current, receive, discard, discardSource, beginPlacement, resumePlacement };
}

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

export function findCutoutAtPoint(cutout: PendingCutout | null, point: ImagePoint) {
  if (cutout && containsOutlinePoint(cutout.origin.outline, point)) return cutout;
}
