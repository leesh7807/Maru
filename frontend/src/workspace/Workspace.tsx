import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import type { ImageItemWithAsset, ImageSourceOrigin, ItemBounds, ItemPoint, SourceItem } from '../item';
import { useDrawingAdapter } from './adapters/drawingAdapter';
import { captureSelection } from './adapters/imageAdapter';
import { ImageItemView, ItemMenu, useItemAdapter } from './adapters/itemAdapter';
import { getSourceButtonId, useSourceAdapter } from './adapters/sourceAdapter';
import { captureWorkspace } from './captureWorkspace';
import type { CapturedSelection, ImageSelection } from './model/selection';
import { initialWorkspaceView, moveViewBy, toViewPoint, toWorkspacePoint, zoomViewAtPoint } from './navigateWorkspace';
import { findSelectionAtPoint } from './selection';
import { SourceImportMenu } from './source-ui/SourceImportMenu';
import { SourceButton } from './source-ui/SourceButton';
import './workspace.css';

type ViewDrag = {
  pointerId: number;
  lastPointerOnScreen: { x: number; y: number };
};

function getItemElement(target: EventTarget | null) {
  return target instanceof Element ? target.closest<HTMLElement>('[data-workspace-item]') : null;
}

export function Workspace() {
  const workspaceRef = useRef<HTMLElement>(null);
  const viewDrag = useRef<ViewDrag | null>(null);
  const snapshotsInProgress = useRef(0);
  const [view, setView] = useState(initialWorkspaceView);
  const [isMovingView, setIsMovingView] = useState(false);
  const [selections, setSelections] = useState<ImageSelection[]>([]);
  const [notice, setNotice] = useState('');
  const [highlightedOutlineId, setHighlightedOutlineId] = useState<string>();
  const items = useItemAdapter(setNotice);
  const sources = useSourceAdapter();
  const openedSource = items.items.find(({ item }) => item.id === sources.openedSourceId);
  const workspaceSelections = selections.filter(({ origin }) => origin.kind === 'workspace');
  const { isSavingImage, addImageItem, moveImageItem } = items.images;
  const { hasImageDrag, preview, startDrag } = items.drag;
  const menu = items.menu;
  const drawing = useDrawingAdapter((element) => {
    const bounds = element.getBoundingClientRect();
    return {
      bounds,
      toContentPoint: ({ x, y }) => toWorkspacePoint(view, { x: x - bounds.left, y: y - bounds.top }),
    };
  });
  const { isActive: isDrawing } = drawing;

  useEffect(() => {
    const workspace = workspaceRef.current;
    if (!workspace) return;

    const zoomFromWheel = (event: WheelEvent) => {
      if (event.deltaY === 0) return;
      event.preventDefault();
      if (viewDrag.current || isDrawing() || hasImageDrag() || snapshotsInProgress.current > 0) return;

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
  }, [hasImageDrag, isDrawing]);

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
    drawing.cancel(event);
    stopMovingView(event);
    menu.cancelPress(event);
  }

  function captureWorkspaceSelection(outline: readonly ItemPoint[]) {
    const workspace = workspaceRef.current;
    if (!workspace) return;
    const result = captureSelection<ImageSourceOrigin>(outline, (bounds) => {
      const { itemIds, ...pixels } = captureWorkspace(workspace, view, outline, bounds);
      return { ...pixels, origin: { kind: 'workspace', itemIds } };
    });
    snapshotsInProgress.current++;
    addSelection({ ...result, image: result.image.finally(() => {
      snapshotsInProgress.current--;
    }) });
  }

  function addSelection({ origin, outline, bounds, capturedAt, image }: CapturedSelection<ImageSourceOrigin>) {
    const imageOrigin = { ...origin, outline, bounds, capturedAt };
    const id = crypto.randomUUID();
    setSelections((current) => [...current, { id, origin: imageOrigin, image: null, isPlacing: false }]);
    void image.then((captured) => {
      setSelections((current) => current.map((cutout) => cutout.id === id ? { ...cutout, image: captured } : cutout));
    }, (error: unknown) => {
      discardSelection(id);
      setNotice('고른 부분을 이미지로 꺼내지 못했어요.');
      console.warn('Could not capture the outlined region.', error);
    });
  }

  function setSelectionPlacing(id: string, isPlacing: boolean) {
    setSelections((current) => current.map((cutout) => cutout.id === id ? { ...cutout, isPlacing } : cutout));
  }

  function discardSelection(id: string) {
    setSelections((current) => current.filter((cutout) => cutout.id !== id));
  }

  function discardSourceSelections(sourceId: string) {
    setSelections((current) => current.filter(({ origin }) => origin.kind !== 'source' || origin.itemId !== sourceId));
  }

  function getBoundsOnScreen(bounds: ItemBounds, workspace: HTMLElement) {
    const rect = workspace.getBoundingClientRect();
    const position = toViewPoint(view, bounds);
    return {
      x: position.x + rect.left, y: position.y + rect.top,
      width: bounds.width * view.scale, height: bounds.height * view.scale,
    };
  }

  function findWorkspaceSelection(event: PointerEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    return findSelectionAtPoint(workspaceSelections, toWorkspacePoint(view, { x: event.clientX - rect.left, y: event.clientY - rect.top }));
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

  function pickSelection(event: PointerEvent<HTMLElement>, selection: ImageSelection, boundsOnScreen: ItemBounds) {
    const { image, id, origin } = selection;
    if (!image || selection.isPlacing || isSavingImage(id)) return;
    startDrag(event, {
      id, image: image.blob, origin, boundsOnScreen, movingItem: false,
      placeAt(bounds, pointer) {
        const placement = getPlacement(bounds, pointer);
        if (!placement) return;
        setSelectionPlacing(id, true);
        void addImageItem({ id, origin, image, placement }).then((placed) => {
          if (placed) discardSelection(id);
          else setSelectionPlacing(id, false);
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
    sources.openSource(source.id, toViewPoint(view, source.placement));
  }

  function addBrowserTabSource(sourceId: string) {
    const centerInWorkspace = toWorkspacePoint(view, {
      x: window.innerWidth / 2,
      y: window.innerHeight / 2,
    });
    openSource(items.addBrowserTabSource(sourceId, centerInWorkspace));
  }

  async function removeItem(itemId: string) {
    if (hasImageDrag()) return;
    const target = items.items.find(({ item }) => item.id === itemId);
    if (target?.kind === 'source' && sources.isChoosingTab) return;
    const removed = await items.removeItem(itemId);
    if (removed?.kind === 'source') {
      sources.removeSource(itemId);
      discardSourceSelections(itemId);
    }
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
        onClickCapture={drawing.preventClickAfterLine}
        onKeyDown={(event) => {
          if (event.key !== 'Delete') return;
          const itemId = getItemElement(event.target)?.dataset.workspaceItem;
          if (!itemId) return;
          event.preventDefault();
          void removeItem(itemId);
        }}
        onPointerDown={(event) => {
          if (viewDrag.current || isDrawing() || hasImageDrag()) return;
          if (event.button === 0) drawing.start(event);
          if (event.button === 2 && snapshotsInProgress.current === 0) {
            const selection = findWorkspaceSelection(event);
            const target = getItemElement(event.target);
            const selectedItem = items.items.find(({ item }) => item.id === target?.dataset.workspaceItem);
            if (selection) {
              pickSelection(event, selection, getBoundsOnScreen(selection.origin.bounds, event.currentTarget));
            } else if (target && selectedItem) {
              menu.startPress(event, selectedItem.item.id, target);
              if (selectedItem.kind === 'image') pickImageItem(event, selectedItem);
            } else {
              startMovingView(event);
            }
          }
        }}
        onPointerMove={(event) => {
          drawing.extend(event);
          if (sources.openedSourceId && drawing.hasStartedLine()) sources.closeWindow();
          moveViewToPointer(event);
          menu.movePress(event);
          if (event.buttons === 0) setHighlightedOutlineId(findWorkspaceSelection(event)?.id);
        }}
        onPointerUp={(event) => {
          const result = drawing.finish(event);
          if (result?.outline) captureWorkspaceSelection(result.outline);
          moveViewToPointer(event);
          stopMovingView(event);
          menu.finishPress(event);
        }}
        onPointerCancel={cancelPointerGesture}
        onLostPointerCapture={cancelPointerGesture}
        onPointerLeave={() => setHighlightedOutlineId(undefined)}
      >
        <div className="workspace-plane">
          {items.items.map((entry) => entry.kind === 'source' ? (
            <SourceButton
              key={entry.item.id}
              id={getSourceButtonId(entry.item.id)}
              sourceId={entry.item.id}
              positionInWorkspace={entry.item.placement}
              name={entry.item.name}
              isOpen={sources.openedSourceId === entry.item.id}
              isSharing={sources.isSharing(entry.item.id)}
              onOpen={() => openSource(entry.item)}
            />
          ) : (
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
            />
          ))}
          {drawing.renderOverlay({
            outlines: workspaceSelections.map(({ id, origin, image, isPlacing }) => ({
              id, points: origin.outline, pending: !image || isPlacing,
            })),
            highlightedOutlineId,
          })}
        </div>
      </main>
      <SourceImportMenu
        isChoosingTab={sources.isChoosingTab}
        shareBrowserTab={sources.shareBrowserTab}
        onBrowserTabImported={addBrowserTabSource}
      />
      <ItemMenu target={menu.target} onRemove={(itemId) => { void removeItem(itemId); }} />
      {openedSource?.kind === 'source' && sources.renderWindow(openedSource.item, {
        selections: selections.filter(({ origin }) => origin.kind === 'source' && origin.itemId === openedSource.item.id),
        hasImageDrag, addSelection, pickSelection,
        discardSelections: () => discardSourceSelections(openedSource.item.id),
      })}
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
