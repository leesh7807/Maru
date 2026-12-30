import { useEffect, useLayoutEffect, useRef } from 'react';
import { SourceVideoPreview } from './SourceVideoPreview';
import './source.css';

type SourceViewerProps = {
  name: string;
  openingPointInViewport: { x: number; y: number };
  stream: MediaStream | undefined;
  onClose: () => void;
  onStopSharing: () => void;
};

const outsideClickToleranceInPixels = 5;

export function SourceViewer({
  name,
  openingPointInViewport,
  stream,
  onClose,
  onStopSharing,
}: SourceViewerProps) {
  const viewerRef = useRef<HTMLElement>(null);

  useLayoutEffect(() => {
    const viewer = viewerRef.current;
    if (!viewer) return;

    viewer.focus({ preventScroll: true });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const { left, top, width, height } = viewer.getBoundingClientRect();
    const offsetX = openingPointInViewport.x - left - width / 2;
    const offsetY = openingPointInViewport.y - top - height / 2;
    const animation = viewer.animate([
      { transform: `translate(${offsetX}px, ${offsetY}px) scale(0.26)`, opacity: 0.45 },
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
    ], {
      duration: 220,
      easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
    });
    return () => animation.cancel();
  }, [openingPointInViewport]);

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
      const marker = document.querySelector<HTMLElement>('[aria-controls="source-viewer"]');
      onClose();
      window.requestAnimationFrame(() => marker?.focus({ preventScroll: true }));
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
  }, [onClose]);

  return (
    <section
      ref={viewerRef}
      id="source-viewer"
      className="source-viewer"
      data-view={stream ? 'content' : 'record'}
      role="dialog"
      aria-label={name}
      tabIndex={-1}
    >
      {stream ? (
        <>
          <div className="source-viewer-content">
            <SourceVideoPreview name={name} stream={stream} />
          </div>
          <div className="source-viewer-actions">
            <button type="button" className="source-stop-sharing" aria-label="공유 중지" onClick={onStopSharing}>중지</button>
          </div>
        </>
      ) : (
        <div className="source-record">
          <h1>{name}</h1>
          <p>공유가 끝났어요.</p>
        </div>
      )}
    </section>
  );
}
