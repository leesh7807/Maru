import { useCallback, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { getVideoGeometry, SourceVideoPreview, SourceWindow, useBrowserTabSharing } from '../../source';
import { captureCutout, findCutoutAtPoint } from '../cutout';
import type { ItemBounds, ItemPoint, SourceItem } from '../item';
import type { CapturedCutout, PendingCutout } from '../model/cutout';
import { useDrawingAdapter } from './drawingAdapter';

type SourceDrawing = {
  cutout: PendingCutout | null;
  hasImageDrag: () => boolean;
  receiveCutout: (result: CapturedCutout) => void;
  pickCutout: (event: PointerEvent<HTMLElement>, cutout: PendingCutout, bounds: ItemBounds) => void;
  onDrawingStarted: () => void;
  discardCutout: () => void;
};

export function getSourceButtonId(sourceId: string) {
  return `source-button-${sourceId}`;
}

export function useSourceAdapter() {
  const { streams, isChoosingTab, shareBrowserTab, stopSharing } = useBrowserTabSharing();
  const [opened, setOpened] = useState<{ id: string; openingPointInView: ItemPoint } | null>(null);
  const close = useCallback(() => setOpened(null), []);
  const closeFromKeyboard = useCallback(() => {
    close();
    if (!opened) return;
    const id = getSourceButtonId(opened.id);
    window.requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));
  }, [close, opened]);

  function openSource(sourceId: string, openingPointInView: ItemPoint) {
    setOpened({ id: sourceId, openingPointInView });
  }

  function removeSource(sourceId: string) {
    stopSharing(sourceId);
    closeWindowForSource(sourceId);
  }

  function closeWindowForSource(sourceId: string) {
    setOpened((current) => current?.id === sourceId ? null : current);
  }

  function renderWindow(source: SourceItem, drawing: SourceDrawing) {
    if (opened?.id !== source.id) return null;
    const stream = streams.get(source.id);
    const name = source.title?.trim() || source.name;
    const content = stream ? {
      preview: <VideoWithDrawing sourceId={source.id} name={name} stream={stream} drawing={drawing} />,
      actions: (
        <button type="button" className="source-stop-sharing" aria-label="공유 중지" onClick={() => {
          stopSharing(source.id);
          drawing.discardCutout();
        }}>중지</button>
      ),
    } : undefined;

    return (
      <SourceWindow
        key={source.id}
        name={name}
        openingPointInView={opened.openingPointInView}
        onClose={close}
        onCloseFromKeyboard={closeFromKeyboard}
        content={content}
        recordContent={<div className="source-record"><h1>{name}</h1><p>공유가 끝났어요.</p></div>}
      />
    );
  }

  return {
    openedSourceId: opened?.id, isChoosingTab, shareBrowserTab, openSource, removeSource, renderWindow,
    closeWindow: close, closeWindowForSource,
    isSharing: (sourceId: string) => streams.has(sourceId),
  };
}

function VideoWithDrawing({ sourceId, name, stream, drawing }: {
  sourceId: string;
  name: string;
  stream: MediaStream;
  drawing: SourceDrawing;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [highlightedOutlineId, setHighlightedOutlineId] = useState<string>();
  const { hasImageDrag } = drawing;

  function getGeometry(preview: HTMLElement) {
    const video = videoRef.current;
    if (!video) return null;
    return getVideoGeometry(preview.getBoundingClientRect(), video.getBoundingClientRect(), {
      width: video.videoWidth,
      height: video.videoHeight,
    });
  }

  const videoDrawing = useDrawingAdapter(getGeometry);
  const { isActive } = videoDrawing;
  const isBusy = useCallback(() => isActive() || hasImageDrag(), [isActive, hasImageDrag]);

  function cutoutAtSize(width: number, height: number) {
    const cutout = drawing.cutout;
    const origin = cutout?.origin;
    return origin?.kind === 'source' && origin.frameWidth === width && origin.frameHeight === height ? cutout : null;
  }

  function findVideoCutout(event: PointerEvent<HTMLElement>) {
    const geometry = getGeometry(event.currentTarget);
    const video = videoRef.current;
    if (!geometry || !video) return;
    const { left, top, width, height } = geometry.bounds;
    const { clientX: x, clientY: y } = event;
    if (x < left || x > left + width || y < top || y > top + height) return;
    const cutout = findCutoutAtPoint(cutoutAtSize(video.videoWidth, video.videoHeight), geometry.toContentPoint({ x, y }));
    if (!cutout) return;
    const { bounds } = cutout.origin;
    return {
      cutout,
      bounds: { ...geometry.toScreenPoint(bounds), width: bounds.width * geometry.scale, height: bounds.height * geometry.scale },
    };
  }

  return (
    <SourceVideoPreview
      name={name}
      stream={stream}
      videoRef={videoRef}
      interaction={{
        isActive: isBusy,
        reset: videoDrawing.reset,
        start(event) {
          if (event.button === 0) {
            videoDrawing.start(event);
            return true;
          }
          if (event.button !== 2) return false;
          const found = findVideoCutout(event);
          if (!found) return false;
          drawing.pickCutout(event, found.cutout, found.bounds);
          return true;
        },
        extend(event) {
          const hadLine = videoDrawing.hasStartedLine();
          videoDrawing.extend(event);
          if (!hadLine && videoDrawing.hasStartedLine()) drawing.onDrawingStarted();
          if (event.buttons === 0) setHighlightedOutlineId(findVideoCutout(event)?.cutout.id);
        },
        finish(event) {
          const result = videoDrawing.finish(event);
          const video = videoRef.current;
          if (!result?.outline || !video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
          const { videoWidth: width, videoHeight: height } = video;
          drawing.receiveCutout(captureCutout(result.outline, () => ({
            source: video,
            sourceBounds: { x: 0, y: 0, width, height },
            origin: { kind: 'source', itemId: sourceId, name, frameWidth: width, frameHeight: height },
          })));
        },
        cancel: videoDrawing.cancel,
        leave: () => setHighlightedOutlineId(undefined),
        preventClick: videoDrawing.preventClickAfterLine,
        renderOverlay: (size, transform) => {
          const cutout = cutoutAtSize(size.width, size.height);
          return videoDrawing.renderOverlay({
            outlines: cutout ? [{ id: cutout.id, points: cutout.origin.outline, pending: !cutout.isReady || cutout.isPlacing }] : [],
            highlightedOutlineId,
            contentSize: size,
            style: { transform },
          });
        },
      }}
    />
  );
}
