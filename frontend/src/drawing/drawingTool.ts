import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { findLoop } from './findLoop';
import { containsScreenPoint, toNormalizedLinePoint, toScreenPoint } from './lineCoordinates';
import type { DrawingResult, GetLineGeometry, LineGeometry, LinePoint, LineSmoothingOptions } from './model/line';
import { moveLinePointTowardPointer, resolveFollowHalfLifeInMilliseconds } from './smoothLine';

type ActiveLine = {
  pointerOnScreen: LinePoint;
  lastDrawnPointOnScreen: LinePoint;
  animationFrameId: number | null;
  lastUpdatedAt: number;
  pointsOnScreen: LinePoint[];
};

type LineGesture = {
  pointerId: number;
  captureTarget: Element;
  startOnScreen: LinePoint;
  geometry: LineGeometry;
  followHalfLifeInMilliseconds: number;
  line: ActiveLine | null;
};

const dragThresholdInPixels = 5;

function exceedsDragThreshold(event: PointerEvent<HTMLElement>, startOnScreen: LinePoint) {
  return Math.hypot(event.clientX - startOnScreen.x, event.clientY - startOnScreen.y) > dragThresholdInPixels;
}

function recordPointerPoint(line: ActiveLine, point: LinePoint) {
  const last = line.pointsOnScreen[line.pointsOnScreen.length - 1];
  if (last.x !== point.x || last.y !== point.y) line.pointsOnScreen.push(point);
}

export function useDrawingTool(getLineGeometry: GetLineGeometry, {
  lineSmoothing,
}: { lineSmoothing?: LineSmoothingOptions } = {}) {
  const gestureRef = useRef<LineGesture | null>(null);
  const suppressPointerClick = useRef(false);
  const [linePoints, setLinePoints] = useState<LinePoint[]>([]);
  const hasLineGesture = useCallback(() => gestureRef.current !== null, []);
  const hasStartedLine = useCallback(() => gestureRef.current?.line != null, []);

  const stopGesture = useCallback(() => {
    const gesture = gestureRef.current;
    if (!gesture) return;
    gestureRef.current = null;
    const frameId = gesture.line?.animationFrameId;
    if (frameId != null) window.cancelAnimationFrame(frameId);
    if (gesture.captureTarget.hasPointerCapture(gesture.pointerId)) {
      gesture.captureTarget.releasePointerCapture(gesture.pointerId);
    }
  }, []);

  useEffect(() => stopGesture, [stopGesture]);

  const resetLine = useCallback(() => {
    stopGesture();
    setLinePoints([]);
  }, [stopGesture]);

  function startLine(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || event.pointerType === 'touch' || gestureRef.current) return;
    const geometry = getLineGeometry(event.currentTarget);
    const startOnScreen = { x: event.clientX, y: event.clientY };
    if (!geometry || geometry.bounds.width <= 0 || geometry.bounds.height <= 0
      || !containsScreenPoint(geometry.bounds, startOnScreen)) return;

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
      line: null,
    };
  }

  function appendLinePoint(gesture: LineGesture, line: ActiveLine, pointOnScreen: LinePoint) {
    const lastPoint = line.lastDrawnPointOnScreen;
    if (lastPoint.x === pointOnScreen.x && lastPoint.y === pointOnScreen.y) return;
    line.lastDrawnPointOnScreen = pointOnScreen;
    setLinePoints((points) => [...points, gesture.geometry.toContentPoint(pointOnScreen)]);
  }

  function advanceLine(frameTime: number) {
    const gesture = gestureRef.current;
    if (!gesture?.line) return;

    const { line, followHalfLifeInMilliseconds } = gesture;
    const pointOnScreen = moveLinePointTowardPointer({
      linePointOnScreen: line.lastDrawnPointOnScreen,
      pointerOnScreen: line.pointerOnScreen,
      elapsedInMilliseconds: Math.max(0, frameTime - line.lastUpdatedAt),
      followHalfLifeInMilliseconds,
    });
    line.lastUpdatedAt = frameTime;
    appendLinePoint(gesture, line, pointOnScreen);
    line.animationFrameId = pointOnScreen === line.pointerOnScreen
      ? null
      : window.requestAnimationFrame(advanceLine);
  }

  function extendLine(event: PointerEvent<HTMLElement>) {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) return;
    if ((event.buttons & 1) === 0) {
      cancelLine(event);
      return;
    }

    const pointerOnScreen = { x: event.clientX, y: event.clientY };
    if (!gesture.line) {
      if (!exceedsDragThreshold(event, gesture.startOnScreen)) return;
      suppressPointerClick.current = true;
      setLinePoints([gesture.geometry.toContentPoint(gesture.startOnScreen)]);
      gesture.line = {
        pointerOnScreen,
        lastDrawnPointOnScreen: gesture.startOnScreen,
        animationFrameId: null,
        lastUpdatedAt: 0,
        pointsOnScreen: [gesture.startOnScreen],
      };
    }

    const { line } = gesture;
    recordPointerPoint(line, pointerOnScreen);
    line.pointerOnScreen = pointerOnScreen;
    if (gesture.followHalfLifeInMilliseconds === 0) {
      appendLinePoint(gesture, line, pointerOnScreen);
    } else if (line.animationFrameId === null) {
      const lastPoint = line.lastDrawnPointOnScreen;
      if (lastPoint.x === pointerOnScreen.x && lastPoint.y === pointerOnScreen.y) return;
      line.lastUpdatedAt = performance.now();
      line.animationFrameId = window.requestAnimationFrame(advanceLine);
    }
  }

  function cancelLine(event: PointerEvent<HTMLElement>) {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) return;
    stopGesture();
    if (gesture.line) setLinePoints([]);
  }

  function finishLine(event: PointerEvent<HTMLElement>): DrawingResult | null {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId || event.button !== 0) return null;
    const { geometry, line } = gesture;
    if (line || exceedsDragThreshold(event, gesture.startOnScreen)) suppressPointerClick.current = true;

    if (!line) {
      cancelLine(event);
      return null;
    }

    recordPointerPoint(line, { x: event.clientX, y: event.clientY });
    const { bounds, toContentPoint } = geometry;
    const outline = findLoop(line.pointsOnScreen.map((point) => toNormalizedLinePoint(bounds, point)));
    const outlineOnScreen = outline?.map((point) => toScreenPoint(bounds, point));
    cancelLine(event);
    return {
      line: line.pointsOnScreen.map(toContentPoint),
      outline: outlineOnScreen?.every((point) => containsScreenPoint(bounds, point))
        ? outlineOnScreen.map(toContentPoint)
        : null,
    };
  }

  function preventClickAfterLine(event: MouseEvent<HTMLElement>) {
    if (!suppressPointerClick.current || event.detail === 0) return;
    suppressPointerClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return {
    linePoints,
    hasLineGesture,
    hasStartedLine,
    startLine,
    extendLine,
    finishLine,
    cancelLine,
    resetLine,
    preventClickAfterLine,
  };
}
