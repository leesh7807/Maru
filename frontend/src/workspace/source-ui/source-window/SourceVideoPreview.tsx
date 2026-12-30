import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { LinePreview } from '../../../drawing/LinePreview';
import type { DrawingCanvas } from '../../../drawing/drawingCanvas';
import { useStrokeDrawing } from '../../../drawing/useStrokeDrawing';
import { getVideoDrawingGeometry } from './getVideoDrawingGeometry';
import type { VideoSize } from './getVideoDrawingGeometry';

type PreviewView = { scale: number; offsetX: number; offsetY: number };
type PreviewPan = { pointerId: number; lastX: number; lastY: number };

const fittedView: PreviewView = { scale: 1, offsetX: 0, offsetY: 0 };
const maximumZoom = 4;

function clampPreviewViewToVideo(view: PreviewView, width: number, height: number, aspectRatio: number): PreviewView {
  if (view.scale === 1) return fittedView;

  const videoWidth = Math.min(width, height * aspectRatio) * view.scale;
  const videoHeight = Math.min(height, width / aspectRatio) * view.scale;
  const maximumOffsetX = Math.max(0, (videoWidth - width) / 2);
  const maximumOffsetY = Math.max(0, (videoHeight - height) / 2);
  const offsetX = Math.max(-maximumOffsetX, Math.min(maximumOffsetX, view.offsetX));
  const offsetY = Math.max(-maximumOffsetY, Math.min(maximumOffsetY, view.offsetY));

  return offsetX === view.offsetX && offsetY === view.offsetY ? view : { ...view, offsetX, offsetY };
}

export function SourceVideoPreview({ name, stream }: { name: string; stream: MediaStream }) {
  const previewRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const previewPan = useRef<PreviewPan | null>(null);
  const [view, setView] = useState(fittedView);
  const [isPanning, setIsPanning] = useState(false);
  const [videoSize, setVideoSize] = useState<VideoSize | null>(null);
  const drawingCanvas: DrawingCanvas = {
    getGeometry(preview) {
      const video = videoRef.current;
      if (!video) return null;
      return getVideoDrawingGeometry(preview.getBoundingClientRect(), video.getBoundingClientRect(), {
        width: video.videoWidth,
        height: video.videoHeight,
      });
    },
  };
  const drawing = useStrokeDrawing(drawingCanvas);
  const { isDrawing, resetDrawing } = drawing;

  useEffect(() => {
    const preview = previewRef.current;
    const video = videoRef.current;
    if (!preview || !video) return;
    video.srcObject = stream;

    const clampViewAfterResize = () => {
      if (!video.videoWidth || !video.videoHeight) return;
      const { width, height } = preview.getBoundingClientRect();
      const videoAspectRatio = video.videoWidth / video.videoHeight;
      setView((current) => clampPreviewViewToVideo(current, width, height, videoAspectRatio));
    };
    const previewResizeObserver = new ResizeObserver(clampViewAfterResize);

    const syncVideoSize = () => {
      const { videoWidth, videoHeight } = video;
      if (!videoWidth || !videoHeight) return;
      resetDrawing();
      setVideoSize({ width: videoWidth, height: videoHeight });
      clampViewAfterResize();
    };

    const zoomAtPointer = (event: WheelEvent) => {
      if (event.deltaY === 0 || !video.videoWidth || !video.videoHeight) return;
      event.preventDefault();
      if (previewPan.current || isDrawing()) return;

      const { left, top, width, height } = preview.getBoundingClientRect();
      const pointerXFromCenter = event.clientX - left - width / 2;
      const pointerYFromCenter = event.clientY - top - height / 2;
      const videoAspectRatio = video.videoWidth / video.videoHeight;
      let deltaInPixels = event.deltaY;
      if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) deltaInPixels *= 16;
      if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) deltaInPixels *= height;

      setView((current) => {
        const scale = Math.min(maximumZoom, Math.max(1, current.scale * Math.exp(-deltaInPixels * 0.002)));
        if (scale === 1) return fittedView;
        if (scale === current.scale) return current;

        const scaleRatio = scale / current.scale;
        return clampPreviewViewToVideo({
          scale,
          offsetX: pointerXFromCenter + (current.offsetX - pointerXFromCenter) * scaleRatio,
          offsetY: pointerYFromCenter + (current.offsetY - pointerYFromCenter) * scaleRatio,
        }, width, height, videoAspectRatio);
      });
    };

    video.addEventListener('resize', syncVideoSize);
    preview.addEventListener('wheel', zoomAtPointer, { passive: false });
    previewResizeObserver.observe(preview);
    return () => {
      previewResizeObserver.disconnect();
      video.removeEventListener('resize', syncVideoSize);
      preview.removeEventListener('wheel', zoomAtPointer);
      video.srcObject = null;
    };
  }, [isDrawing, resetDrawing, stream]);

  function startPanning(event: PointerEvent<HTMLElement>) {
    if (event.button !== 2 || view.scale === 1 || previewPan.current) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    previewPan.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
    setIsPanning(true);
  }

  function stopPanning(event: PointerEvent<HTMLElement>) {
    if (previewPan.current?.pointerId !== event.pointerId) return;

    previewPan.current = null;
    setIsPanning(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function panToPointer(event: PointerEvent<HTMLElement>) {
    const gesture = previewPan.current;
    if (gesture?.pointerId !== event.pointerId) return;
    if ((event.buttons & 2) === 0) {
      stopPanning(event);
      return;
    }

    const deltaX = event.clientX - gesture.lastX;
    const deltaY = event.clientY - gesture.lastY;
    gesture.lastX = event.clientX;
    gesture.lastY = event.clientY;
    const video = videoRef.current;
    if (!video?.videoWidth || !video.videoHeight) return;
    const { width, height } = event.currentTarget.getBoundingClientRect();
    const videoAspectRatio = video.videoWidth / video.videoHeight;

    setView((current) => clampPreviewViewToVideo({
      scale: current.scale,
      offsetX: current.offsetX + deltaX,
      offsetY: current.offsetY + deltaY,
    }, width, height, videoAspectRatio));
  }

  function cancelPointerGesture(event: PointerEvent<HTMLElement>) {
    drawing.cancelStroke(event);
    stopPanning(event);
  }

  const transform = `translate(${view.offsetX}px, ${view.offsetY}px) scale(${view.scale})`;

  return (
    <section
      ref={previewRef}
      className="source-preview"
      aria-label="원본"
      data-panning={isPanning || undefined}
      onContextMenu={(event) => event.preventDefault()}
      onClickCapture={drawing.preventClickAfterStroke}
      onPointerDown={(event) => {
        if (previewPan.current || isDrawing()) return;
        if (event.button === 0 && videoSize) drawing.startStroke(event);
        if (event.button === 2) startPanning(event);
      }}
      onPointerMove={(event) => {
        drawing.extendStroke(event);
        panToPointer(event);
      }}
      onPointerUp={(event) => {
        drawing.finishStroke(event);
        if (event.button === 2) stopPanning(event);
      }}
      onPointerCancel={cancelPointerGesture}
      onLostPointerCapture={cancelPointerGesture}
    >
      <video
        ref={videoRef}
        aria-label={name}
        style={{ transform }}
        autoPlay
        muted
        playsInline
      />
      {videoSize && (
        <LinePreview
          strokePoints={drawing.strokePoints}
          closedOutline={drawing.closedOutline}
          canvasSize={videoSize}
          style={{ transform }}
        />
      )}
    </section>
  );
}
