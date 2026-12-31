import { useEffect, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { LinePreview } from '../../line/LinePreview';
import { useDrawLine } from '../../line/useDrawLine';
import { getVideoLineGeometry } from './getVideoLineGeometry';
import type { VideoSize } from './getVideoLineGeometry';

type PreviewView = { scale: number; offsetX: number; offsetY: number };
type PreviewDrag = { pointerId: number; lastX: number; lastY: number };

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
  const previewDrag = useRef<PreviewDrag | null>(null);
  const [view, setView] = useState(fittedView);
  const [isMovingView, setIsMovingView] = useState(false);
  const [videoSize, setVideoSize] = useState<VideoSize | null>(null);
  const line = useDrawLine((preview) => {
    const video = videoRef.current;
    if (!video) return null;
    return getVideoLineGeometry(preview.getBoundingClientRect(), video.getBoundingClientRect(), {
      width: video.videoWidth,
      height: video.videoHeight,
    });
  });
  const { hasLineGesture, resetLine } = line;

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
      resetLine();
      setVideoSize({ width: videoWidth, height: videoHeight });
      clampViewAfterResize();
    };

    const zoomAtPointer = (event: WheelEvent) => {
      if (event.deltaY === 0 || !video.videoWidth || !video.videoHeight) return;
      event.preventDefault();
      if (previewDrag.current || hasLineGesture()) return;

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
  }, [hasLineGesture, resetLine, stream]);

  function startMovingView(event: PointerEvent<HTMLElement>) {
    if (event.button !== 2 || view.scale === 1 || previewDrag.current) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    previewDrag.current = { pointerId: event.pointerId, lastX: event.clientX, lastY: event.clientY };
    setIsMovingView(true);
  }

  function stopMovingView(event: PointerEvent<HTMLElement>) {
    if (previewDrag.current?.pointerId !== event.pointerId) return;

    previewDrag.current = null;
    setIsMovingView(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function moveViewToPointer(event: PointerEvent<HTMLElement>) {
    const gesture = previewDrag.current;
    if (gesture?.pointerId !== event.pointerId) return;
    if ((event.buttons & 2) === 0) {
      stopMovingView(event);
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
    line.cancelLine(event);
    stopMovingView(event);
  }

  const transform = `translate(${view.offsetX}px, ${view.offsetY}px) scale(${view.scale})`;

  return (
    <section
      ref={previewRef}
      className="source-preview"
      aria-label="원본"
      data-moving-view={isMovingView || undefined}
      onContextMenu={(event) => event.preventDefault()}
      onClickCapture={line.preventClickAfterLine}
      onPointerDown={(event) => {
        if (previewDrag.current || hasLineGesture()) return;
        if (event.button === 0 && videoSize) line.startLine(event);
        if (event.button === 2) startMovingView(event);
      }}
      onPointerMove={(event) => {
        line.extendLine(event);
        moveViewToPointer(event);
      }}
      onPointerUp={(event) => {
        line.finishLine(event);
        if (event.button === 2) stopMovingView(event);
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
          linePoints={line.linePoints}
          closedOutline={line.closedOutline}
          contentSize={videoSize}
          style={{ transform }}
        />
      )}
    </section>
  );
}
