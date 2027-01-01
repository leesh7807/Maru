import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { ImageOrigin, ItemBounds, ItemPoint } from './model/item';

export const itemDragThresholdInPixels = 5;

type DragImageOptions = {
  id: string;
  movingItem: boolean;
  image: Blob | Promise<HTMLCanvasElement>;
  origin: ImageOrigin;
  boundsOnScreen: ItemBounds;
  placeAt: (boundsOnScreen: ItemBounds, pointerOnScreen: ItemPoint) => void;
  confirmAtOrigin?: () => void;
};

type DraggedImage = Blob | HTMLCanvasElement;

type ImageDrag = Omit<DragImageOptions, 'image'> & {
  image: DraggedImage | null;
  pointerId: number;
  captureTarget: HTMLElement;
  startOnScreen: ItemPoint;
  positionOnScreen: ItemPoint;
  anchor: ItemPoint;
  moved: boolean;
};

function getDraggedBounds(drag: ImageDrag, position: ItemPoint): ItemBounds {
  return {
    ...drag.boundsOnScreen,
    x: position.x - drag.anchor.x,
    y: position.y - drag.anchor.y,
  };
}

export function useDragImage() {
  const active = useRef<ImageDrag | null>(null);
  const [preview, setPreview] = useState<{
    id: string; movingItem: boolean; image: DraggedImage; origin: ImageOrigin; boundsOnScreen: ItemBounds; anchor: ItemPoint;
  } | null>(null);
  const hasImageDrag = useCallback(() => active.current !== null, []);

  const cancelDrag = useCallback(() => {
    const drag = active.current;
    if (!drag) return;
    active.current = null;
    if (drag.captureTarget.hasPointerCapture(drag.pointerId)) {
      drag.captureTarget.releasePointerCapture(drag.pointerId);
    }
    setPreview(null);
  }, []);

  const refreshPreview = useCallback((drag: ImageDrag) => {
    const { id, movingItem, image, origin, anchor, positionOnScreen } = drag;
    if (!drag.moved || !image) return;
    setPreview({ id, movingItem, image, origin, anchor, boundsOnScreen: getDraggedBounds(drag, positionOnScreen) });
  }, []);

  useEffect(() => {
    function move(event: PointerEvent) {
      const drag = active.current;
      if (drag?.pointerId !== event.pointerId) return;
      if ((event.buttons & 2) === 0) {
        cancelDrag();
        return;
      }
      if (!drag.moved && Math.hypot(event.clientX - drag.startOnScreen.x, event.clientY - drag.startOnScreen.y) <= itemDragThresholdInPixels) return;
      drag.moved = true;
      drag.positionOnScreen = { x: event.clientX, y: event.clientY };
      refreshPreview(drag);
    }

    function finish(event: PointerEvent) {
      const drag = active.current;
      if (drag?.pointerId !== event.pointerId || event.button !== 2) return;
      const point = { x: event.clientX, y: event.clientY };
      cancelDrag();
      if (drag.moved || Math.hypot(point.x - drag.startOnScreen.x, point.y - drag.startOnScreen.y) > itemDragThresholdInPixels) {
        drag.placeAt(getDraggedBounds(drag, point), point);
      } else {
        drag.confirmAtOrigin?.();
      }
    }

    function cancel(event: PointerEvent) {
      if (active.current?.pointerId === event.pointerId) cancelDrag();
    }

    function cancelWithKeyboard(event: KeyboardEvent) {
      if (event.key !== 'Escape' || !hasImageDrag()) return;
      event.preventDefault();
      cancelDrag();
    }

    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', finish, true);
    window.addEventListener('pointercancel', cancel, true);
    window.addEventListener('lostpointercapture', cancel, true);
    window.addEventListener('keydown', cancelWithKeyboard, true);
    window.addEventListener('blur', cancelDrag);
    return () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', finish, true);
      window.removeEventListener('pointercancel', cancel, true);
      window.removeEventListener('lostpointercapture', cancel, true);
      window.removeEventListener('keydown', cancelWithKeyboard, true);
      window.removeEventListener('blur', cancelDrag);
      cancelDrag();
    };
  }, [cancelDrag, hasImageDrag, refreshPreview]);

  function startDrag(event: ReactPointerEvent<HTMLElement>, options: DragImageOptions) {
    if (active.current || event.button !== 2) return;
    const startOnScreen = { x: event.clientX, y: event.clientY };
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const drag: ImageDrag = {
      ...options,
      image: options.image instanceof Blob ? options.image : null,
      pointerId: event.pointerId,
      captureTarget: event.currentTarget,
      startOnScreen,
      positionOnScreen: startOnScreen,
      anchor: { x: startOnScreen.x - options.boundsOnScreen.x, y: startOnScreen.y - options.boundsOnScreen.y },
      moved: false,
    };
    active.current = drag;
    if (!(options.image instanceof Blob)) {
      void options.image.then((pixels) => {
        if (active.current !== drag) return;
        drag.image = pixels;
        refreshPreview(drag);
      }, () => {
        if (active.current === drag) cancelDrag();
      });
    }
  }

  return { hasImageDrag, preview, startDrag };
}
