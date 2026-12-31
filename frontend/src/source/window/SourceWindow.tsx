import { useEffect, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import './sourceWindow.css';

type SourceWindowProps = {
  name: string;
  openingPointInView: { x: number; y: number };
  recordContent: ReactNode;
  content?: { preview: ReactNode; actions: ReactNode };
  onClose: () => void;
  onCloseFromKeyboard: () => void;
};

const outsideClickToleranceInPixels = 5;

export function SourceWindow({
  name,
  openingPointInView,
  recordContent,
  content,
  onClose,
  onCloseFromKeyboard,
}: SourceWindowProps) {
  const viewerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    viewer.focus({ preventScroll: true });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const { left, top, width, height } = viewer.getBoundingClientRect();
    const offsetX = openingPointInView.x - left - width / 2;
    const offsetY = openingPointInView.y - top - height / 2;
    const animation = viewer.animate([
      { transform: `translate(${offsetX}px, ${offsetY}px) scale(0.26)`, opacity: 0.45 },
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    ], {
      duration: 220,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    });
    return () => animation.cancel();
  }, [openingPointInView]);

  useEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    let outsidePress: { pointerId: number; button: number; x: number; y: number } | null = null;

    const rememberOutsidePress = (event: PointerEvent) => {
      const { target, pointerId, button, clientX: x, clientY: y } = event;
      outsidePress = (button === 0 || button === 2) && target instanceof Node && !viewer.contains(target)
        ? { pointerId, button, x, y }
        : null;
    };

    const discardOutsideDrag = (event: PointerEvent) => {
      if (outsidePress?.pointerId !== event.pointerId) return;
      if (Math.hypot(event.clientX - outsidePress.x, event.clientY - outsidePress.y) > outsideClickToleranceInPixels) {
        outsidePress = null;
      }
    };

    const closeOnOutsideClick = (event: PointerEvent) => {
      if (outsidePress?.pointerId !== event.pointerId) return;
      discardOutsideDrag(event);

      const press = outsidePress;
      outsidePress = null;
      if (press?.button === event.button && event.target instanceof Node && !viewer.contains(event.target)) {
        onClose();
      }
    };

    const cancelOutsidePress = (event: PointerEvent) => {
      if (outsidePress?.pointerId === event.pointerId) outsidePress = null;
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector(':popover-open')) return;
      event.preventDefault();
      onCloseFromKeyboard();
    };

    document.addEventListener('pointerdown', rememberOutsidePress, true);
    document.addEventListener('pointermove', discardOutsideDrag, true);
    document.addEventListener('pointerup', closeOnOutsideClick, true);
    document.addEventListener('pointercancel', cancelOutsidePress, true);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', rememberOutsidePress, true);
      document.removeEventListener('pointermove', discardOutsideDrag, true);
      document.removeEventListener('pointerup', closeOnOutsideClick, true);
      document.removeEventListener('pointercancel', cancelOutsidePress, true);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose, onCloseFromKeyboard]);

  return (
    <section
      ref={viewerRef}
      id="source-viewer"
      className="source-viewer"
      data-view={content ? 'content' : 'record'}
      role="dialog"
      aria-label={name}
      tabIndex={-1}
    >
      {content ? (
        <>
          <div className="source-viewer-content">{content.preview}</div>
          <div className="source-viewer-actions">{content.actions}</div>
        </>
      ) : recordContent}
    </section>
  );
}
