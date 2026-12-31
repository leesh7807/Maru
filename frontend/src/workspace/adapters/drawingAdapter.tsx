import type { ComponentProps } from 'react';
import { DrawingOverlay, useDrawingTool } from '../../drawing';
import type { GetLineGeometry } from '../../drawing';

export function useDrawingAdapter(getGeometry: GetLineGeometry) {
  const tool = useDrawingTool(getGeometry);

  function renderOverlay(props: Omit<ComponentProps<typeof DrawingOverlay>, 'linePoints'>) {
    return <DrawingOverlay {...props} linePoints={tool.linePoints} />;
  }

  return {
    start: tool.startLine,
    extend: tool.extendLine,
    finish: tool.finishLine,
    cancel: tool.cancelLine,
    reset: tool.resetLine,
    isActive: tool.hasLineGesture,
    hasStartedLine: tool.hasStartedLine,
    preventClickAfterLine: tool.preventClickAfterLine,
    renderOverlay,
  };
}
