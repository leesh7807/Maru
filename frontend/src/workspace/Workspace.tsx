import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { useBrowserTabSharing } from '../source/browser-tab/useBrowserTabSharing';
import { getRegionBounds } from './captureRegion';
import { captureWorkspace } from './captureWorkspace';
import { createBrowserTabSourceItem } from './item/createBrowserTabSourceItem';
import { findCutoutAtPoint } from './item/cutout';
import type { CapturedCutout } from './item/cutout';
import { useDragImage } from './item/dragImage';
import { ImageItemView } from './item/ImageItemView';
import type { ImageItemWithAsset, ImageOrigin, ItemBounds, ItemImage, ItemPoint } from './item/imageItem';
import { useImageItems } from './item/imageItems';
import type { SourceItem } from './item/sourceItem';
import { LinePreview } from './line/LinePreview';
import { useDrawLine } from './line/drawLine';
import { initialWorkspaceView, moveViewBy, toViewPoint, toWorkspacePoint, zoomViewAtPoint } from './navigateWorkspace';
import {
  loadTemporarySourceItems,
  removeTemporarySourceItem,
  saveTemporarySourceItem,
} from './persistence/temporarySourceStorage';
import { SourceImportMenu } from './source-ui/SourceImportMenu';
import { SourceButton } from './source-ui/SourceButton';
import { SourceViewerAdapter } from './source-ui/source-window/SourceViewerAdapter';
import './workspace.css';

type OpenedSource = {
  id: string;
  openingPointInView: { x: number; y: number };
};

type ViewDrag = {
  pointerId: number;
  lastPointerOnScreen: { x: number; y: number };
};

function getSourceButtonId(sourceId: string) {
  return `source-button-${sourceId}`;
}

export function Workspace() {
  const workspaceRef = useRef<HTMLElement>(null);
  const viewDrag = useRef<ViewDrag | null>(null);
  const snapshotsInProgress = useRef(0);
  const [view, setView] = useState(initialWorkspaceView);
  const [isMovingView, setIsMovingView] = useState(false);
  const [sourceItems, setSourceItems] = useState(loadTemporarySourceItems);
  const [cutouts, setCutouts] = useState<CapturedCutout[]>([]);
  const [notice, setNotice] = useState('');
  const { imageItems, isSavingImage, addImageItem, moveImageItem, deleteImageItem } = useImageItems(setNotice);
  const [highlightedOutlineId, setHighlightedOutlineId] = useState<string>();
  const [openedSource, setOpenedSource] = useState<OpenedSource | null>(null);
  const { streams, isChoosingTab, shareBrowserTab, stopSharing } = useBrowserTabSharing();
  const openedSourceItem = sourceItems.find((source) => source.id === openedSource?.id);
  const workspaceCutouts = cutouts.filter(({ origin }) => origin.kind === 'workspace');
  const { hasImageDrag, preview, startDrag } = useDragImage();
  const line = useDrawLine((element) => {
    const bounds = element.getBoundingClientRect();
    return {
      bounds,
      toContentPoint: ({ x, y }) => toWorkspacePoint(view, { x: x - bounds.left, y: y - bounds.top }),
    };
  }, { onClosedOutline: captureFromWorkspace });
  const { hasLineGesture } = line;
  const closeSourceViewer = useCallback(() => setOpenedSource(null), []);
  const closeSourceViewerFromKeyboard = useCallback(() => {
    closeSourceViewer();
    if (!openedSource) return;
    const buttonId = getSourceButtonId(openedSource.id);
    window.requestAnimationFrame(() => document.getElementById(buttonId)?.focus({ preventScroll: true }));
  }, [closeSourceViewer, openedSource]);

  useEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) return;

    const zoomFromWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      if (viewDrag.current || hasLineGesture() || hasImageDrag() || snapshotsInProgress.current > 0) return;

      const { left, top, height } = workspace.getBoundingClientRect();
      const pointerInView = { x: event.clientX - left, y: event.clientY - top };
      let deltaInPixels = event.deltaY;
      if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) deltaInPixels *= 16;
      if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) deltaInPixels *= height;

      const scaleFactor = Math.exp(-deltaInPixels * 0.0015);
      setView((current) => zoomViewAtPoint(current, pointerInView, scaleFactor));
    };

    workspace.addEventListener('wheel', zoomFromWheel, { passive: false });
    return () => workspace.removeEventListener('wheel', zoomFromWheel);
  }, [hasImageDrag, hasLineGesture]);

  function startMovingView(event: PointerEvent<HTMLElement>) {
    if (event.button !== 2 || viewDrag.current || event.target !== event.currentTarget) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    viewDrag.current = {
      pointerId: event.pointerId,
      lastPointerOnScreen: { x: event.clientX, y: event.clientY },
    };
    setIsMovingView(true);
  }

  function stopMovingView(event: PointerEvent<HTMLElement>) {
    if (viewDrag.current?.pointerId !== event.pointerId) return;

    viewDrag.current = null;
    setIsMovingView(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function moveViewToPointer(event: PointerEvent<HTMLElement>) {
    const drag = viewDrag.current;
    if (drag?.pointerId !== event.pointerId) return;

    if (event.type === 'pointermove' && (event.buttons & 2) === 0) {
      stopMovingView(event);
      return;
    }

    const pointerOnScreen = { x: event.clientX, y: event.clientY };
    const deltaInView = {
      x: pointerOnScreen.x - drag.lastPointerOnScreen.x,
      y: pointerOnScreen.y - drag.lastPointerOnScreen.y,
    };
    drag.lastPointerOnScreen = pointerOnScreen;

    if (deltaInView.x !== 0 || deltaInView.y !== 0) {
      setView((current) => moveViewBy(current, deltaInView));
    }
  }

  function cancelPointerGesture(event: PointerEvent<HTMLElement>) {
    line.cancelLine(event);
    stopMovingView(event);
  }

  function addCutout(origin: ImageOrigin, image: Promise<ItemImage>) {
    const id = crypto.randomUUID();
    setCutouts((current) => [...current, { id, origin, image: null, isPlacing: false }]);
    void image.then((captured) => {
      setCutouts((current) => current.map((cutout) => cutout.id === id ? { ...cutout, image: captured } : cutout));
    }, (error: unknown) => {
      discardCutout(id);
      setNotice('고른 부분을 이미지로 꺼내지 못했어요.');
      console.warn('Could not capture the outlined region.', error);
    });
  }

  function setCutoutPlacing(id: string, isPlacing: boolean) {
    setCutouts((current) => current.map((cutout) => cutout.id === id ? { ...cutout, isPlacing } : cutout));
  }

  function discardCutout(id: string) {
    setCutouts((current) => current.filter((cutout) => cutout.id !== id));
  }

  function discardSourceCutouts(sourceId: string) {
    setCutouts((current) => current.filter(({ origin }) => origin.kind !== 'source' || origin.itemId !== sourceId));
  }

  function captureFromWorkspace(outline: readonly ItemPoint[]) {
    const workspace = workspaceRef.current;
    if (!workspace) return;
    const bounds = getRegionBounds(outline);
    const { image, itemIds } = captureWorkspace(workspace, view, outline, bounds);
    snapshotsInProgress.current++;
    addCutout({ kind: 'workspace', itemIds, outline, bounds, capturedAt: Date.now() }, image.finally(() => {
      snapshotsInProgress.current--;
    }));
  }

  function getBoundsOnScreen(bounds: ItemBounds, workspace: HTMLElement) {
    const rect = workspace.getBoundingClientRect();
    const position = toViewPoint(view, bounds);
    return {
      x: position.x + rect.left, y: position.y + rect.top,
      width: bounds.width * view.scale, height: bounds.height * view.scale,
    };
  }

  function findWorkspaceCutout(event: PointerEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return findCutoutAtPoint(workspaceCutouts, toWorkspacePoint(view, { x: event.clientX - rect.left, y: event.clientY - rect.top }));
  }

  function getPlacement(bounds: ItemBounds, pointer: ItemPoint) {
    const workspace = workspaceRef.current;
    if (!workspace?.contains(document.elementFromPoint(pointer.x, pointer.y))) return;
    const rect = workspace.getBoundingClientRect();
    return {
      ...toWorkspacePoint(view, { x: bounds.x - rect.left, y: bounds.y - rect.top }),
      width: bounds.width / view.scale, height: bounds.height / view.scale,
    };
  }

  function pickCutout(event: PointerEvent<HTMLElement>, cutout: CapturedCutout, boundsOnScreen: ItemBounds) {
    const { image, id, origin } = cutout;
    if (!image || cutout.isPlacing || isSavingImage(id)) return;
    startDrag(event, {
      id, image: image.blob, origin, boundsOnScreen, movingItem: false,
      placeAt(bounds, pointer) {
        const placement = getPlacement(bounds, pointer);
        if (!placement) return;
        setCutoutPlacing(id, true);
        void addImageItem({ id, origin, image, placement }).then((placed) => {
          if (placed) discardCutout(id);
          else setCutoutPlacing(id, false);
        });
      },
    });
  }

  function pickImageItem(event: PointerEvent<HTMLElement>, entry: ImageItemWithAsset) {
    const { item, image } = entry;
    if (isSavingImage(item.id)) return;
    startDrag(event, {
      id: item.id, image, origin: item.origin, movingItem: true,
      boundsOnScreen: getBoundsOnScreen(item.placement, event.currentTarget),
      placeAt(bounds, pointer) {
        const placement = getPlacement(bounds, pointer);
        if (placement) void moveImageItem(entry, placement);
      },
    });
  }

  function openSource(source: SourceItem) {
    setOpenedSource({
      id: source.id,
      openingPointInView: toViewPoint(view, source.positionInWorkspace),
    });
  }

  function addBrowserTabSource(sourceId: string) {
    const centerInWorkspace = toWorkspacePoint(view, {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    });
    const source = createBrowserTabSourceItem(sourceId, centerInWorkspace, sourceItems);
    setSourceItems((current) => [...current, source]);
    try {
      saveTemporarySourceItem(source);
    } catch (error) {
      console.warn('이 원본 자리를 브라우저에 저장하지 못했어요.', error);
    }
    openSource(source);
  }

  function removeSource(sourceId: string) {
    if (isChoosingTab) return;
    try {
      removeTemporarySourceItem(sourceId);
    } catch (error) {
      console.warn('브라우저에서 이 원본 자리를 지우지 못했어요.', error);
      return;
    }
    stopSharing(sourceId);
    discardSourceCutouts(sourceId);
    setSourceItems((current) => current.filter((source) => source.id !== sourceId));
    setOpenedSource((current) => current?.id === sourceId ? null : current);
  }

  const workspaceStyle = {
    '--workspace-offset-x': `${view.offsetInView.x}px`,
    '--workspace-offset-y': `${view.offsetInView.y}px`,
    '--workspace-scale': view.scale,
  } as CSSProperties;

  return (
    <>
      <main
        ref={workspaceRef}
        className="workspace"
        aria-label="마루 작업 공간"
        data-moving-view={isMovingView || undefined}
        style={workspaceStyle}
        onContextMenu={(event) => event.preventDefault()}
        onClickCapture={line.preventClickAfterLine}
        onPointerDown={(event) => {
          if (viewDrag.current || hasLineGesture() || hasImageDrag()) return;
          if (event.button === 0) line.startLine(event);
          if (event.button === 2 && snapshotsInProgress.current === 0) {
            const cutout = findWorkspaceCutout(event);
            const target = event.target instanceof Element ? event.target.closest('[data-workspace-item]') : null;
            const selectedItem = imageItems.find(({ item }) => item.id === target?.getAttribute('data-workspace-item'));
            if (cutout) pickCutout(event, cutout, getBoundsOnScreen(cutout.origin.bounds, event.currentTarget));
            else if (selectedItem) pickImageItem(event, selectedItem);
            else startMovingView(event);
          }
        }}
        onPointerMove={(event) => {
          line.extendLine(event);
          moveViewToPointer(event);
          if (event.buttons === 0) setHighlightedOutlineId(findWorkspaceCutout(event)?.id);
        }}
        onPointerUp={(event) => {
          line.finishLine(event);
          moveViewToPointer(event);
          stopMovingView(event);
        }}
        onPointerCancel={cancelPointerGesture}
        onLostPointerCapture={cancelPointerGesture}
        onPointerLeave={() => setHighlightedOutlineId(undefined)}
      >
        <div className="workspace-plane">
          {sourceItems.map((source) => (
            <SourceButton
              key={source.id}
              id={getSourceButtonId(source.id)}
              sourceId={source.id}
              positionInWorkspace={source.positionInWorkspace}
              name={source.name}
              isOpen={openedSource?.id === source.id}
              isSharing={streams.has(source.id)}
              onOpen={() => openSource(source)}
              onRemove={() => removeSource(source.id)}
            />
          ))}
          {imageItems.map((entry) => (
            <ImageItemView
              key={entry.item.id}
              itemId={entry.item.id}
              name={entry.item.name}
              image={entry.image}
              origin={entry.item.origin}
              style={{
                left: entry.item.placement.x, top: entry.item.placement.y,
                width: entry.item.placement.width, height: entry.item.placement.height,
                visibility: preview?.movingItem && preview.id === entry.item.id ? 'hidden' : undefined,
              }}
              onRemove={() => { if (!hasImageDrag()) void deleteImageItem(entry); }}
            />
          ))}
          <LinePreview
            linePoints={line.linePoints}
            outlines={workspaceCutouts.map(({ id, origin, image, isPlacing }) => ({
              id, points: origin.outline, pending: !image || isPlacing,
            }))}
            highlightedOutlineId={highlightedOutlineId}
          />
        </div>
      </main>
      <SourceImportMenu
        isChoosingTab={isChoosingTab}
        shareBrowserTab={shareBrowserTab}
        onBrowserTabImported={addBrowserTabSource}
      />
      {openedSourceItem && openedSource && (
        <SourceViewerAdapter
          key={openedSourceItem.id}
          source={openedSourceItem}
          openingPointInView={openedSource.openingPointInView}
          stream={streams.get(openedSourceItem.id)}
          videoCutouts={{
            cutouts: cutouts.filter(({ origin }) => origin.kind === 'source' && origin.itemId === openedSourceItem.id),
            hasImageDrag, addCutout, pickCutout,
          }}
          onClose={closeSourceViewer}
          onCloseFromKeyboard={closeSourceViewerFromKeyboard}
          onStopSharing={() => {
            stopSharing(openedSourceItem.id);
            discardSourceCutouts(openedSourceItem.id);
          }}
        />
      )}
      {preview && (
        <ImageItemView
          image={preview.image}
          origin={preview.origin}
          name="이미지 조각"
          style={{
            left: preview.boundsOnScreen.x, top: preview.boundsOnScreen.y,
            width: preview.boundsOnScreen.width, height: preview.boundsOnScreen.height,
            transformOrigin: `${preview.anchor.x}px ${preview.anchor.y}px`,
          }}
        />
      )}
      {notice && <p className="workspace-notice" role="status">{notice}</p>}
    </>
  );
}
