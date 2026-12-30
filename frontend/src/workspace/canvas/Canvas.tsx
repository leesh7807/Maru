import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, Dispatch, PointerEvent, ReactNode, SetStateAction } from 'react';
import { LinePreview } from '../../drawing/LinePreview';
import type { DrawingCanvas } from '../../drawing/drawingCanvas';
import type { LineSmoothingOptions } from '../../drawing/lineSmoothing';
import { useStrokeDrawing } from '../../drawing/useStrokeDrawing';
import { panCanvas, toWorkspacePoint, zoomCanvasAtPoint } from './canvasCoordinates';
import type { CanvasOffsetAndScale } from './canvasCoordinates';
import './canvas.css';

type PanGesture = {
  pointerId: number;
  lastPointerOnScreen: { x: number; y: number };
};

type CanvasProps = {
  offsetAndScale: CanvasOffsetAndScale;
  setOffsetAndScale: Dispatch<SetStateAction<CanvasOffsetAndScale>>;
  lineSmoothing?: LineSmoothingOptions;
  children: ReactNode;
};

export function Canvas({ offsetAndScale, setOffsetAndScale, lineSmoothing, children }: CanvasProps) {
  const canvasRef = useRef<HTMLElement>(null);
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
    const canvas = canvasRef.current;
    if (!canvas) return;

    const zoomFromWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      if (panGesture.current || isDrawing()) return;

      const { left, top, height } = canvas.getBoundingClientRect();
      const pointerInView = { x: event.clientX - left, y: event.clientY - top };
      let deltaInPixels = event.deltaY;
      if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) deltaInPixels *= 16;
      if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) deltaInPixels *= height;

      const scaleFactor = Math.exp(-deltaInPixels * 0.0015);
      setOffsetAndScale((current) => zoomCanvasAtPoint(current, pointerInView, scaleFactor));
    };

    canvas.addEventListener('wheel', zoomFromWheel, { passive: false });
    return () => canvas.removeEventListener('wheel', zoomFromWheel);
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
      setOffsetAndScale((current) => panCanvas(current, deltaInView));
    }
  }

  function cancelPointerGesture(event: PointerEvent<HTMLElement>) {
    drawing.cancelStroke(event);
    stopPanning(event);
  }

  const canvasStyle = {
    '--canvas-offset-x': `${offsetAndScale.offsetInView.x}px`,
    '--canvas-offset-y': `${offsetAndScale.offsetInView.y}px`,
    '--canvas-scale': offsetAndScale.scale,
  } as CSSProperties;

  return (
    <main
      ref={canvasRef}
      className="canvas"
      aria-label="마루 작업 공간"
      data-panning={isPanning || undefined}
      style={canvasStyle}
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
      <div className="canvas-plane">
        {children}
        <LinePreview strokePoints={drawing.strokePoints} closedOutline={drawing.closedOutline} />
      </div>
    </main>
  );
}
