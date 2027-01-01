import { useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { itemDragThresholdInPixels } from './dragImage';
import type { ItemPoint } from './model/item';
import './itemMenu.css';

type ItemMenuTarget = {
  itemId: string;
  element: HTMLElement;
  point: ItemPoint;
};

type ItemPress = ItemMenuTarget & { pointerId: number };

export function useItemMenu() {
  const press = useRef<ItemPress | null>(null);
  const [target, setTarget] = useState<ItemMenuTarget | null>(null);

  function startPress(event: PointerEvent<HTMLElement>, itemId: string, element: HTMLElement) {
    press.current = { itemId, element, pointerId: event.pointerId, point: { x: event.clientX, y: event.clientY } };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function cancelPress(event: PointerEvent<HTMLElement>) {
    if (press.current?.pointerId === event.pointerId) press.current = null;
  }

  function movePress(event: PointerEvent<HTMLElement>) {
    const current = press.current;
    if (current?.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - current.point.x, event.clientY - current.point.y) > itemDragThresholdInPixels) {
      cancelPress(event);
    }
  }

  function finishPress(event: PointerEvent<HTMLElement>) {
    movePress(event);
    const current = press.current;
    if (current?.pointerId !== event.pointerId || event.button !== 2) return;
    cancelPress(event);
    setTarget({ itemId: current.itemId, element: current.element, point: { x: event.clientX, y: event.clientY } });
  }

  return { target, startPress, movePress, finishPress, cancelPress };
}

const menuMarginInPixels = 4;

export function ItemMenu({ target, onRemove }: { target: ItemMenuTarget | null; onRemove: (itemId: string) => void }) {
  const menuRef = useRef<HTMLDivElement>(null);
  const removeButton = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu || !target?.element.isConnected) return;
    if (!menu.matches(':popover-open')) {
      target.element.focus({ preventScroll: true });
      menu.showPopover();
    }

    const { width, height } = menu.getBoundingClientRect();
    const left = Math.min(target.point.x + menuMarginInPixels, window.innerWidth - width - menuMarginInPixels);
    const top = Math.min(target.point.y + menuMarginInPixels, window.innerHeight - height - menuMarginInPixels);
    menu.style.left = `${Math.max(menuMarginInPixels, left)}px`;
    menu.style.top = `${Math.max(menuMarginInPixels, top)}px`;
    removeButton.current?.focus({ preventScroll: true });
  }, [target]);

  return (
    <div ref={menuRef} className="item-menu" role="group" aria-label="객체 메뉴" popover="auto">
      <button
        ref={removeButton}
        type="button"
        onClick={() => {
          menuRef.current?.hidePopover();
          if (target) onRemove(target.itemId);
        }}
      >
        삭제
      </button>
    </div>
  );
}
