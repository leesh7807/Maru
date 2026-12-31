import { useRef } from 'react';
import type { PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import type { SourceItem } from '../item/sourceItem';
import './sourceButton.css';

type SourceButtonProps = {
  id: string;
  sourceId: string;
  positionInWorkspace: SourceItem['positionInWorkspace'];
  name: string;
  isOpen: boolean;
  isSharing: boolean;
  onOpen: () => void;
  onRemove: () => void;
};

const rightClickToleranceInPixels = 5;
const menuMarginInPixels = 4;

export function SourceButton({ id, sourceId, positionInWorkspace, name, isOpen, isSharing, onOpen, onRemove }: SourceButtonProps) {
  const rightPress = useRef<{ pointerId: number; x: number; y: number } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  function startRightPress(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 2) return;
    rightPress.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function cancelRightPress(event: PointerEvent<HTMLButtonElement>) {
    if (rightPress.current?.pointerId === event.pointerId) rightPress.current = null;
  }

  function cancelRightDrag(event: PointerEvent<HTMLButtonElement>) {
    const press = rightPress.current;
    if (press?.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > rightClickToleranceInPixels) {
      cancelRightPress(event);
    }
  }

  function openMenuOnRightClick(event: PointerEvent<HTMLButtonElement>) {
    cancelRightDrag(event);
    if (rightPress.current?.pointerId !== event.pointerId || event.button !== 2) return;
    cancelRightPress(event);

    const menu = menuRef.current;
    if (!menu) return;
    if (!menu.matches(':popover-open')) {
      event.currentTarget.focus({ preventScroll: true });
      menu.showPopover();
    }

    const { width, height } = menu.getBoundingClientRect();
    const left = Math.min(event.clientX + menuMarginInPixels, window.innerWidth - width - menuMarginInPixels);
    const top = Math.min(event.clientY + menuMarginInPixels, window.innerHeight - height - menuMarginInPixels);
    menu.style.left = `${Math.max(menuMarginInPixels, left)}px`;
    menu.style.top = `${Math.max(menuMarginInPixels, top)}px`;
    menu.querySelector('button')?.focus({ preventScroll: true });
  }

  return (
    <>
      <button
        id={id}
        type="button"
        className="source-button"
      data-workspace-item={sourceId}
        style={{ left: positionInWorkspace.x, top: positionInWorkspace.y }}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={isOpen ? 'source-viewer' : undefined}
        aria-keyshortcuts="Delete"
        onClick={onOpen}
        onPointerDown={startRightPress}
        onPointerMove={cancelRightDrag}
        onPointerUp={openMenuOnRightClick}
        onPointerCancel={cancelRightPress}
        onLostPointerCapture={cancelRightPress}
        onKeyDown={(event) => {
          if (event.key !== 'Delete') return;
          event.preventDefault();
          onRemove();
        }}
      >
        <span className="source-label">
          {isSharing && <span className="source-live-dot" role="img" aria-label="공유 중" />}
          {name}
        </span>
      </button>
      {createPortal(
        <div
          ref={menuRef}
          className="source-context-menu"
          role="group"
          aria-label="원본 자리 메뉴"
          popover="auto"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => {
              menuRef.current?.hidePopover();
              onRemove();
            }}
          >
            삭제
          </button>
        </div>,
        document.body,
      )}
    </>
  );
}
