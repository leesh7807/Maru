import { useCallback, useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import type { ImageOrigin, ItemBounds, ItemPoint } from './model/item';

export const itemDragThresholdInPixels = 5;

type DragImageOptions = {
  id: string;
  movingItem: boolean;
  image: Blob;
  origin: ImageOrigin;
  boundsOnScreen: ItemBounds;
  placeAt: (boundsOnScreen: ItemBounds, pointerOnScreen: ItemPoint) => void;
};

type ImageDrag = DragImageOptions & {
  pointerId: number;
  captureTarget: HTMLElement;
  startOnScreen: ItemPoint;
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
  const [preview, setPreview] = useState<(DragImageOptions & { anchor: ItemPoint }) | null>(null);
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
      setPreview({ ...drag, boundsOnScreen: getDraggedBounds(drag, { x: event.clientX, y: event.clientY }) });
    }

    function finish(event: PointerEvent) {
      const drag = active.current;
      if (drag?.pointerId !== event.pointerId || event.button !== 2) return;
      const point = { x: event.clientX, y: event.clientY };
      cancelDrag();
      if (drag.moved) drag.placeAt(getDraggedBounds(drag, point), point);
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
  }, [cancelDrag, hasImageDrag]);

  function startDrag(event: ReactPointerEvent<HTMLElement>, options: DragImageOptions) {
    if (active.current || event.button !== 2) return;
    const startOnScreen = { x: event.clientX, y: event.clientY };
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    active.current = {
      ...options,
      pointerId: event.pointerId,
      captureTarget: event.currentTarget,
      startOnScreen,
      anchor: { x: startOnScreen.x - options.boundsOnScreen.x, y: startOnScreen.y - options.boundsOnScreen.y },
      moved: false,
    };
  }

  return { hasImageDrag, preview, startDrag };
}
