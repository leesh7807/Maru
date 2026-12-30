import { useCallback, useEffect, useRef, useState } from 'react';
import type { MouseEvent, PointerEvent } from 'react';
import { workspacePointAtViewportPoint } from '../workspaceViewport';
import type { WorkspaceViewport } from '../workspaceViewport';
import { moveLinePointTowardPointer, resolveFollowHalfLifeInMilliseconds } from './lineSmoothing';
import type { LinePoint, LineSmoothingOptions } from './lineSmoothing';

type DrawingLine = {
  pointerOnScreen: LinePoint;
  lastDrawnPointOnScreen: LinePoint;
  animationFrameId: number | null;
  lastUpdatedAt: number;
};

type LineGesture = {
  pointerId: number;
  captureTarget: Element;
  startOnScreen: LinePoint;
  toWorkspacePoint: (pointOnScreen: LinePoint) => LinePoint;
  followHalfLifeInMilliseconds: number;
  drawing: DrawingLine | null;
};

const dragThresholdInPixels = 5;

function exceedsDragThreshold(event: PointerEvent<HTMLElement>, startOnScreen: LinePoint) {
  return Math.hypot(event.clientX - startOnScreen.x, event.clientY - startOnScreen.y) > dragThresholdInPixels;
}

export function useLineGesture(viewport: WorkspaceViewport, lineSmoothing?: LineSmoothingOptions) {
  const lineGesture = useRef<LineGesture | null>(null);
  const suppressPointerClick = useRef(false);
  const [pointsInWorkspace, setPointsInWorkspace] = useState<LinePoint[]>([]);
  const hasActiveLineGesture = useCallback(() => lineGesture.current !== null, []);

  useEffect(() => () => {
    const frameId = lineGesture.current?.drawing?.animationFrameId;
    if (frameId != null) window.cancelAnimationFrame(frameId);
  }, []);

  function startLine(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0 || event.pointerType === 'touch' || lineGesture.current) return;

    // Capture on the pressed element so a short click still goes to that element.
    const captureTarget = event.target instanceof Element ? event.target : event.currentTarget;
    captureTarget.setPointerCapture(event.pointerId);
    const { left, top } = event.currentTarget.getBoundingClientRect();
    suppressPointerClick.current = false;
    lineGesture.current = {
      pointerId: event.pointerId,
      captureTarget,
      startOnScreen: { x: event.clientX, y: event.clientY },
      toWorkspacePoint: ({ x, y }) => workspacePointAtViewportPoint(viewport, { x: x - left, y: y - top }),
      followHalfLifeInMilliseconds: resolveFollowHalfLifeInMilliseconds(lineSmoothing),
      drawing: null,
    };
  }

  function appendLinePoint(gesture: LineGesture, drawing: DrawingLine, pointOnScreen: LinePoint) {
    const lastPoint = drawing.lastDrawnPointOnScreen;
    if (lastPoint.x === pointOnScreen.x && lastPoint.y === pointOnScreen.y) return;
    drawing.lastDrawnPointOnScreen = pointOnScreen;
    const pointInWorkspace = gesture.toWorkspacePoint(pointOnScreen);
    setPointsInWorkspace((points) => [...points, pointInWorkspace]);
  }

  function advanceLine(frameTime: number) {
    const gesture = lineGesture.current;
    if (!gesture?.drawing) return;

    const { drawing, followHalfLifeInMilliseconds } = gesture;
    const pointOnScreen = moveLinePointTowardPointer({
      linePointOnScreen: drawing.lastDrawnPointOnScreen,
      pointerOnScreen: drawing.pointerOnScreen,
      elapsedInMilliseconds: Math.max(0, frameTime - drawing.lastUpdatedAt),
      followHalfLifeInMilliseconds,
    });
    drawing.lastUpdatedAt = frameTime;
    appendLinePoint(gesture, drawing, pointOnScreen);

    drawing.animationFrameId = pointOnScreen === drawing.pointerOnScreen
      ? null
      : window.requestAnimationFrame(advanceLine);
  }

  function extendLine(event: PointerEvent<HTMLElement>) {
    const gesture = lineGesture.current;
    if (gesture?.pointerId !== event.pointerId) return;
    if ((event.buttons & 1) === 0) {
      cancelLine(event);
      return;
    }

    const pointerOnScreen = { x: event.clientX, y: event.clientY };
    if (!gesture.drawing) {
      if (!exceedsDragThreshold(event, gesture.startOnScreen)) return;
      suppressPointerClick.current = true;
      setPointsInWorkspace([gesture.toWorkspacePoint(gesture.startOnScreen)]);
      gesture.drawing = {
        pointerOnScreen,
        lastDrawnPointOnScreen: gesture.startOnScreen,
        animationFrameId: null,
        lastUpdatedAt: 0,
      };
    }

    const { drawing } = gesture;
    drawing.pointerOnScreen = pointerOnScreen;
    if (gesture.followHalfLifeInMilliseconds === 0) {
      appendLinePoint(gesture, drawing, pointerOnScreen);
    } else if (drawing.animationFrameId === null) {
      const lastPoint = drawing.lastDrawnPointOnScreen;
      if (lastPoint.x === pointerOnScreen.x && lastPoint.y === pointerOnScreen.y) return;
      drawing.lastUpdatedAt = performance.now();
      drawing.animationFrameId = window.requestAnimationFrame(advanceLine);
    }
  }

  function cancelLine(event: PointerEvent<HTMLElement>) {
    const gesture = lineGesture.current;
    if (gesture?.pointerId !== event.pointerId) return;

    lineGesture.current = null;
    if (gesture.drawing) {
      const { animationFrameId } = gesture.drawing;
      if (animationFrameId !== null) window.cancelAnimationFrame(animationFrameId);
      setPointsInWorkspace([]);
    }
    if (gesture.captureTarget.hasPointerCapture(event.pointerId)) {
      gesture.captureTarget.releasePointerCapture(event.pointerId);
    }
  }

  function finishLine(event: PointerEvent<HTMLElement>) {
    const gesture = lineGesture.current;
    if (gesture?.pointerId !== event.pointerId) return;
    if (event.button === 0 && exceedsDragThreshold(event, gesture.startOnScreen)) {
      suppressPointerClick.current = true;
    }
    cancelLine(event);
  }

  function preventClickAfterLine(event: MouseEvent<HTMLElement>) {
    if (!suppressPointerClick.current || event.detail === 0) return;
    suppressPointerClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return {
    pointsInWorkspace,
    hasActiveLineGesture,
    startLine,
    extendLine,
    finishLine,
    cancelLine,
    preventClickAfterLine,
  };
}
