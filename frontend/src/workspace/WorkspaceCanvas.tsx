import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, Dispatch, PointerEvent, ReactNode, SetStateAction } from 'react';
import { panWorkspaceViewport, zoomWorkspaceAtViewportPoint } from './workspaceViewport';
import type { WorkspaceViewport } from './workspaceViewport';
import './workspaceCanvas.css';

type PanGesture = {
  pointerId: number;
  lastPointerOnScreen: { x: number; y: number };
};

type WorkspaceCanvasProps = {
  viewport: WorkspaceViewport;
  setViewport: Dispatch<SetStateAction<WorkspaceViewport>>;
  children: ReactNode;
};

export function WorkspaceCanvas({ viewport, setViewport, children }: WorkspaceCanvasProps) {
  const workspaceRef = useRef<HTMLElement>(null);
  const panGesture = useRef<PanGesture | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  useEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) return;

    const zoomFromWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      if (panGesture.current) return;

      const { left, top, height } = workspace.getBoundingClientRect();
      const pointerInViewport = { x: event.clientX - left, y: event.clientY - top };
      let deltaInPixels = event.deltaY;
      if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) deltaInPixels *= 16;
      if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) deltaInPixels *= height;

      const scaleFactor = Math.exp(-deltaInPixels * 0.0015);
      setViewport((current) => zoomWorkspaceAtViewportPoint(current, pointerInViewport, scaleFactor));
    };

    workspace.addEventListener('wheel', zoomFromWheel, { passive: false });
    return () => workspace.removeEventListener('wheel', zoomFromWheel);
  }, [setViewport]);

  function startPanning(event: PointerEvent<HTMLElement>) {
    if (event.button !== 2 || panGesture.current || event.target !== event.currentTarget) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    panGesture.current = {
      pointerId: event.pointerId,
      lastPointerOnScreen: { x: event.clientX, y: event.clientY },
    };
    setIsPanning(true);
  }

  function stopPanning(event: PointerEvent<HTMLElement>) {
    if (panGesture.current?.pointerId !== event.pointerId) return;

    panGesture.current = null;
    setIsPanning(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function moveViewportToPointer(event: PointerEvent<HTMLElement>) {
    const gesture = panGesture.current;
    if (gesture?.pointerId !== event.pointerId) return;

    if (event.type === 'pointermove' && (event.buttons & 2) === 0) {
      stopPanning(event);
      return;
    }

    const pointerOnScreen = { x: event.clientX, y: event.clientY };
    const deltaInViewport = {
      x: pointerOnScreen.x - gesture.lastPointerOnScreen.x,
      y: pointerOnScreen.y - gesture.lastPointerOnScreen.y,
    };
    gesture.lastPointerOnScreen = pointerOnScreen;

    if (deltaInViewport.x !== 0 || deltaInViewport.y !== 0) {
      setViewport((current) => panWorkspaceViewport(current, deltaInViewport));
    }
  }

  const viewportStyle = {
    '--workspace-origin-x': `${viewport.originInViewport.x}px`,
    '--workspace-origin-y': `${viewport.originInViewport.y}px`,
    '--workspace-scale': viewport.scale,
  } as CSSProperties;

  return (
    <main
      ref={workspaceRef}
      className="workspace"
      aria-label="마루 작업 공간"
      data-panning={isPanning || undefined}
      style={viewportStyle}
      onContextMenu={(event) => event.preventDefault()}
      onPointerDown={startPanning}
      onPointerMove={moveViewportToPointer}
      onPointerUp={(event) => {
        moveViewportToPointer(event);
        stopPanning(event);
      }}
      onPointerCancel={stopPanning}
      onLostPointerCapture={stopPanning}
    >
      <div className="workspace-plane">{children}</div>
    </main>
  );
}
