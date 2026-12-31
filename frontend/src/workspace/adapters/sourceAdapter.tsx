import { useCallback, useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import type { ItemBounds, ImageSourceOrigin, ItemPoint, SourceItem } from '../../item';
import { getVideoGeometry, SourceVideoPreview, SourceWindow, useBrowserTabSharing } from '../../source';
import type { CapturedSelection, ImageSelection } from '../model/selection';
import { findSelectionAtPoint } from '../selection';
import { useDrawingAdapter } from './drawingAdapter';
import { captureSelection } from './imageAdapter';

type SourceDrawing = {
  selections: readonly ImageSelection[];
  hasImageDrag: () => boolean;
  addSelection: (result: CapturedSelection<ImageSourceOrigin>) => void;
  pickSelection: (event: PointerEvent<HTMLElement>, selection: ImageSelection, bounds: ItemBounds) => void;
  discardSelections: () => void;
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
          drawing.discardSelections();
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
    closeWindow: close,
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
  const [highlightedSelectionId, setHighlightedSelectionId] = useState<string>();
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

  function selectionsAtSize(width: number, height: number) {
    return drawing.selections.filter(({ origin }) => origin.kind === 'source'
      && origin.frameWidth === width && origin.frameHeight === height);
  }

  function findSelection(event: PointerEvent<HTMLElement>) {
    const geometry = getGeometry(event.currentTarget);
    const video = videoRef.current;
    if (!geometry || !video) return;
    const { left, top, width, height } = geometry.bounds;
    const { clientX: x, clientY: y } = event;
    if (x < left || x > left + width || y < top || y > top + height) return;
    const selection = findSelectionAtPoint(selectionsAtSize(video.videoWidth, video.videoHeight), geometry.toContentPoint({ x, y }));
    if (!selection) return;
    const { bounds } = selection.origin;
    return {
      selection,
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
          const selected = findSelection(event);
          if (!selected) return false;
          drawing.pickSelection(event, selected.selection, selected.bounds);
          return true;
        },
        extend(event) {
          videoDrawing.extend(event);
          if (event.buttons === 0) setHighlightedSelectionId(findSelection(event)?.selection.id);
        },
        finish(event) {
          const result = videoDrawing.finish(event);
          const video = videoRef.current;
          if (!result?.outline || !video || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
          const { videoWidth: width, videoHeight: height } = video;
          drawing.addSelection(captureSelection<ImageSourceOrigin>(result.outline, () => ({
            source: video,
            sourceBounds: { x: 0, y: 0, width, height },
            origin: { kind: 'source', itemId: sourceId, name, frameWidth: width, frameHeight: height },
          })));
        },
        cancel: videoDrawing.cancel,
        leave: () => setHighlightedSelectionId(undefined),
        preventClick: videoDrawing.preventClickAfterLine,
        renderOverlay: (size, transform) => videoDrawing.renderOverlay({
          outlines: selectionsAtSize(size.width, size.height).map(({ id, origin, image, isPlacing }) => ({
            id, points: origin.outline, pending: !image || isPlacing,
          })),
          highlightedOutlineId: highlightedSelectionId,
          contentSize: size,
          style: { transform },
        }),
      }}
    />
  );
}
