import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { findClosedLoop } from './closedLoop';
import { containsDrawingPoint, drawingPointAtScreenPoint, screenPointAtDrawingPoint } from './drawingCanvas';
import type { DrawingCanvas, DrawingCanvasGeometry } from './drawingCanvas';
import { moveLinePointTowardPointer, resolveFollowHalfLifeInMilliseconds } from './lineSmoothing';
import type { LinePoint, LineSmoothingOptions } from './lineSmoothing';

type ActiveStroke = {
  pointerOnScreen: LinePoint;
  lastDrawnPointOnScreen: LinePoint;
  animationFrameId: number | null;
  lastUpdatedAt: number;
  pointsOnScreen: LinePoint[];
};

type DrawingGesture = {
  pointerId: number;
  captureTarget: Element;
  startOnScreen: LinePoint;
  geometry: DrawingCanvasGeometry;
  followHalfLifeInMilliseconds: number;
  stroke: ActiveStroke | null;
};

const dragThresholdInPixels = 5;

function exceedsDragThreshold(event: PointerEvent<HTMLElement>, startOnScreen: LinePoint) {
  return Math.hypot(event.clientX - startOnScreen.x, event.clientY - startOnScreen.y) > dragThresholdInPixels;
}

function recordPointerPoint(stroke: ActiveStroke, point: LinePoint) {
  const last = stroke.pointsOnScreen[stroke.pointsOnScreen.length - 1];
  if (last.x !== point.x || last.y !== point.y) stroke.pointsOnScreen.push(point);
}

export function useStrokeDrawing(canvas: DrawingCanvas, lineSmoothing?: LineSmoothingOptions) {
  const gestureRef = useRef<DrawingGesture | null>(null);
  const suppressPointerClick = useRef(false);
  const [strokePoints, setStrokePoints] = useState<LinePoint[]>([]);
  const [closedOutline, setClosedOutline] = useState<LinePoint[] | null>(null);
  const isDrawing = useCallback(() => gestureRef.current !== null, []);

  const stopGesture = useCallback(() => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    gestureRef.current = null;
    const frameId = gesture.stroke?.animationFrameId;
    if (frameId != null) window.cancelAnimationFrame(frameId);
    if (gesture.captureTarget.hasPointerCapture(gesture.pointerId)) {
      gesture.captureTarget.releasePointerCapture(gesture.pointerId);
    }
  }, []);

  useEffect(() => stopGesture, [stopGesture]);

  const resetDrawing = useCallback(() => {
    stopGesture();
    setStrokePoints([]);
    setClosedOutline(null);
  }, [stopGesture]);

  function startStroke(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || event.pointerType === 'touch' || gestureRef.current) return;
    const geometry = canvas.getGeometry(event.currentTarget);
    const startOnScreen = { x: event.clientX, y: event.clientY };
    if (!geometry || geometry.bounds.width <= 0 || geometry.bounds.height <= 0
      || !containsDrawingPoint(geometry.bounds, startOnScreen)) return;

    // Capture on the pressed element so a short click still goes to that element.
    const captureTarget = event.target instanceof Element ? event.target : event.currentTarget;
    captureTarget.setPointerCapture(event.pointerId);
    suppressPointerClick.current = false;
    gestureRef.current = {
      pointerId: event.pointerId,
      captureTarget,
      startOnScreen,
      geometry,
      followHalfLifeInMilliseconds: resolveFollowHalfLifeInMilliseconds(lineSmoothing),
      stroke: null,
    };
  }

  function appendStrokePoint(gesture: DrawingGesture, stroke: ActiveStroke, pointOnScreen: LinePoint) {
    const lastPoint = stroke.lastDrawnPointOnScreen;
    if (lastPoint.x === pointOnScreen.x && lastPoint.y === pointOnScreen.y) return;
    stroke.lastDrawnPointOnScreen = pointOnScreen;
    setStrokePoints((points) => [...points, gesture.geometry.toCanvasPoint(pointOnScreen)]);
  }

  function advanceStroke(frameTime: number) {
    const gesture = gestureRef.current;
    if (!gesture?.stroke) return;

    const { stroke, followHalfLifeInMilliseconds } = gesture;
    const pointOnScreen = moveLinePointTowardPointer({
      linePointOnScreen: stroke.lastDrawnPointOnScreen,
      pointerOnScreen: stroke.pointerOnScreen,
      elapsedInMilliseconds: Math.max(0, frameTime - stroke.lastUpdatedAt),
      followHalfLifeInMilliseconds,
    });
    stroke.lastUpdatedAt = frameTime;
    appendStrokePoint(gesture, stroke, pointOnScreen);
    stroke.animationFrameId = pointOnScreen === stroke.pointerOnScreen
      ? null
      : window.requestAnimationFrame(advanceStroke);
  }

  function extendStroke(event: PointerEvent<HTMLElement>) {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) return;
    if ((event.buttons & 1) === 0) {
      cancelStroke(event);
      return;
    }

    const pointerOnScreen = { x: event.clientX, y: event.clientY };
    if (!gesture.stroke) {
      if (!exceedsDragThreshold(event, gesture.startOnScreen)) return;
      suppressPointerClick.current = true;
      setStrokePoints([gesture.geometry.toCanvasPoint(gesture.startOnScreen)]);
      gesture.stroke = {
        pointerOnScreen,
        lastDrawnPointOnScreen: gesture.startOnScreen,
        animationFrameId: null,
        lastUpdatedAt: 0,
        pointsOnScreen: [gesture.startOnScreen],
      };
    }

    const { stroke } = gesture;
    recordPointerPoint(stroke, pointerOnScreen);
    stroke.pointerOnScreen = pointerOnScreen;
    if (gesture.followHalfLifeInMilliseconds === 0) {
      appendStrokePoint(gesture, stroke, pointerOnScreen);
    } else if (stroke.animationFrameId === null) {
      const lastPoint = stroke.lastDrawnPointOnScreen;
      if (lastPoint.x === pointerOnScreen.x && lastPoint.y === pointerOnScreen.y) return;
      stroke.lastUpdatedAt = performance.now();
      stroke.animationFrameId = window.requestAnimationFrame(advanceStroke);
    }
  }

  function cancelStroke(event: PointerEvent<HTMLElement>) {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) return;
    stopGesture();
    if (gesture.stroke) setStrokePoints([]);
  }

  function finishStroke(event: PointerEvent<HTMLElement>) {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId || event.button !== 0) return;
    const { geometry, stroke } = gesture;
    if (stroke || exceedsDragThreshold(event, gesture.startOnScreen)) suppressPointerClick.current = true;

    if (stroke) {
      recordPointerPoint(stroke, { x: event.clientX, y: event.clientY });
      const { bounds, toCanvasPoint } = geometry;
      const outline = findClosedLoop(stroke.pointsOnScreen.map((point) => drawingPointAtScreenPoint(bounds, point)));
      const outlineOnScreen = outline?.map((point) => screenPointAtDrawingPoint(bounds, point));
      if (outlineOnScreen?.every((point) => containsDrawingPoint(bounds, point))) {
        setClosedOutline(outlineOnScreen.map(toCanvasPoint));
      }
    }

    cancelStroke(event);
  }

  function preventClickAfterStroke(event: MouseEvent<HTMLElement>) {
    if (!suppressPointerClick.current || event.detail === 0) return;
    suppressPointerClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return {
    strokePoints,
    closedOutline,
    isDrawing,
    startStroke,
    extendStroke,
    finishStroke,
    cancelStroke,
    resetDrawing,
    preventClickAfterStroke,
  };
}
