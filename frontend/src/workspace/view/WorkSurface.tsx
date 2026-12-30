import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, Dispatch, PointerEvent, ReactNode, SetStateAction } from 'react';
import { LinePreview } from '../../drawing/LinePreview';
import type { DrawingCanvas } from '../../drawing/drawingCanvas';
import type { LineSmoothingOptions } from '../../drawing/lineSmoothing';
import { useStrokeDrawing } from '../../drawing/useStrokeDrawing';
import { panWorkSurface, toWorkspacePoint, zoomWorkSurfaceAtPoint } from './workSurfaceCoordinates';
import type { WorkSurfaceOffsetAndScale } from './workSurfaceCoordinates';
import './workSurface.css';

type PanGesture = {
  pointerId: number;
  lastPointerOnScreen: { x: number; y: number };
};

type WorkSurfaceProps = {
  offsetAndScale: WorkSurfaceOffsetAndScale;
  setOffsetAndScale: Dispatch<SetStateAction<WorkSurfaceOffsetAndScale>>;
  lineSmoothing?: LineSmoothingOptions;
  children: ReactNode;
};

export function WorkSurface({ offsetAndScale, setOffsetAndScale, lineSmoothing, children }: WorkSurfaceProps) {
  const surfaceRef = useRef<HTMLElement>(null);
  const panGesture = useRef<PanGesture | null>(null);
  const [isPanning, setIsPanning] = useState(false);
  const drawingCanvas: DrawingCanvas = {
    getGeometry(element) {
      const bounds = element.getBoundingClientRect();
      return {
        bounds,
        toCanvasPoint: ({ x, y }) => toWorkspacePoint(offsetAndScale, { x: x - bounds.left, y: y - bounds.top }),
      };
    },
  };
  const drawing = useStrokeDrawing(drawingCanvas, lineSmoothing);
  const { isDrawing } = drawing;

  useEffect(() => {
    const surface = surfaceRef.current;
    if (!surface) return;

    const zoomFromWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      if (panGesture.current || isDrawing()) return;

      const { left, top, height } = surface.getBoundingClientRect();
      const pointerInView = { x: event.clientX - left, y: event.clientY - top };
      let deltaInPixels = event.deltaY;
      if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) deltaInPixels *= 16;
      if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) deltaInPixels *= height;

      const scaleFactor = Math.exp(-deltaInPixels * 0.0015);
      setOffsetAndScale((current) => zoomWorkSurfaceAtPoint(current, pointerInView, scaleFactor));
    };

    surface.addEventListener('wheel', zoomFromWheel, { passive: false });
    return () => surface.removeEventListener('wheel', zoomFromWheel);
  }, [isDrawing, setOffsetAndScale]);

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

  function panToPointer(event: PointerEvent<HTMLElement>) {
    const gesture = panGesture.current;
    if (gesture?.pointerId !== event.pointerId) return;

    if (event.type === 'pointermove' && (event.buttons & 2) === 0) {
      stopPanning(event);
      return;
    }

    const pointerOnScreen = { x: event.clientX, y: event.clientY };
    const deltaInView = {
      x: pointerOnScreen.x - gesture.lastPointerOnScreen.x,
      y: pointerOnScreen.y - gesture.lastPointerOnScreen.y,
    };
    gesture.lastPointerOnScreen = pointerOnScreen;

    if (deltaInView.x !== 0 || deltaInView.y !== 0) {
      setOffsetAndScale((current) => panWorkSurface(current, deltaInView));
    }
  }

  function cancelPointerGesture(event: PointerEvent<HTMLElement>) {
    drawing.cancelStroke(event);
    stopPanning(event);
  }

  const surfaceStyle = {
    '--workspace-origin-x': `${offsetAndScale.offsetInView.x}px`,
    '--workspace-origin-y': `${offsetAndScale.offsetInView.y}px`,
    '--workspace-scale': offsetAndScale.scale,
  } as CSSProperties;

  return (
    <main
      ref={surfaceRef}
      className="workspace"
      aria-label="마루 작업 공간"
      data-panning={isPanning || undefined}
      style={surfaceStyle}
      onContextMenu={(event) => event.preventDefault()}
      onClickCapture={drawing.preventClickAfterStroke}
      onPointerDown={(event) => {
        if (panGesture.current || isDrawing()) return;
        if (event.button === 0) drawing.startStroke(event);
        if (event.button === 2) startPanning(event);
      }}
      onPointerMove={(event) => {
        drawing.extendStroke(event);
        panToPointer(event);
      }}
      onPointerUp={(event) => {
        drawing.finishStroke(event);
        panToPointer(event);
        stopPanning(event);
      }}
      onPointerCancel={cancelPointerGesture}
      onLostPointerCapture={cancelPointerGesture}
    >
      <div className="workspace-plane">
        {children}
        <LinePreview strokePoints={drawing.strokePoints} closedOutline={drawing.closedOutline} />
      </div>
    </main>
  );
}
