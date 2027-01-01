import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { useDrawingAdapter } from './adapters/drawingAdapter';
import { prepareCutoutImage } from './adapters/imageAdapter';
import { getSourceButtonId, useSourceAdapter } from './adapters/sourceAdapter';
import { captureWorkspace } from './captureWorkspace';
import { captureCutout, findCutoutAtPoint, usePendingCutout } from './cutout';
import { ImageItemView, ItemMenu, useItems } from './item';
import type { ImageItemWithAsset, ItemBounds, ItemPoint, SourceItem } from './item';
import type { PendingCutout } from './model/cutout';
import { initialWorkspaceView, moveViewBy, toViewPoint, toWorkspacePoint, zoomViewAtPoint } from './navigateWorkspace';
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
  const [notice, setNotice] = useState('');
  const [highlightedOutlineId, setHighlightedOutlineId] = useState<string>();
  const cutouts = usePendingCutout(setNotice);
  const pendingCutout = cutouts.current;
  const items = useItems(setNotice);
  const sources = useSourceAdapter();
  const openedSource = items.items.find(({ item }) => item.id === sources.openedSourceId);
  const workspaceCutout = pendingCutout?.origin.kind === 'workspace' ? pendingCutout : null;
  const { isImageBusy, addImageItem, moveImageItem } = items.images;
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

  function captureWorkspaceCutout(outline: readonly ItemPoint[]) {
    const workspace = workspaceRef.current;
    if (!workspace) return;
    const captured = captureCutout(outline, (bounds) => {
      const { itemIds, ...pixels } = captureWorkspace(workspace, view, outline, bounds);
      return { ...pixels, origin: { kind: 'workspace', itemIds } };
    });
    snapshotsInProgress.current++;
    cutouts.receive({ ...captured, pixels: captured.pixels.finally(() => {
      snapshotsInProgress.current--;
    }) });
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
    return findCutoutAtPoint(workspaceCutout, toWorkspacePoint(view, { x: event.clientX - rect.left, y: event.clientY - rect.top }));
  }

  function getPlacement(bounds: ItemBounds, pointer?: ItemPoint) {
    const workspace = workspaceRef.current;
    if (!workspace || (pointer && !workspace.contains(document.elementFromPoint(pointer.x, pointer.y)))) return;
    const rect = workspace.getBoundingClientRect();
    return {
      ...toWorkspacePoint(view, { x: bounds.x - rect.left, y: bounds.y - rect.top }),
      width: bounds.width / view.scale, height: bounds.height / view.scale,
    };
  }

  async function placeCutout(cutout: PendingCutout, placement: ItemBounds, atOrigin = false) {
    const { id, origin } = cutout;
    if (!cutouts.beginPlacement(id)) return;
    const pixels = await cutout.pixels.catch(() => null);
    if (!pixels) return;

    try {
      const image = await prepareCutoutImage(pixels);
      const placed = await addImageItem({ id, origin, image, placement });
      if (placed) {
        cutouts.discard(id);
        if (atOrigin && origin.kind === 'source') sources.closeWindowForSource(origin.itemId);
      } else {
        cutouts.resumePlacement(id);
      }
    } catch (error) {
      cutouts.resumePlacement(id);
      setNotice('조각을 이미지로 변환하지 못했어요.');
      console.warn('Could not encode the cutout.', error);
    }
  }

  function pickCutout(event: PointerEvent<HTMLElement>, cutout: PendingCutout, boundsOnScreen: ItemBounds) {
    const { id, origin, pixels } = cutout;
    if (cutout.isPlacing || isImageBusy(id)) return;
    startDrag(event, {
      id, image: pixels, origin, boundsOnScreen, movingItem: false,
      placeAt(bounds, pointer) {
        const placement = getPlacement(bounds, pointer);
        if (placement) void placeCutout(cutout, placement);
      },
      confirmAtOrigin() {
        const placement = getPlacement(boundsOnScreen);
        if (placement) void placeCutout(cutout, placement, true);
      },
    });
  }

  function pickImageItem(event: PointerEvent<HTMLElement>, entry: ImageItemWithAsset) {
    const { item, image } = entry;
    if (isImageBusy(item.id)) return;
    startDrag(event, {
      id: item.id, image, origin: item.origin, movingItem: true,
      boundsOnScreen: getBoundsOnScreen(item.placement, event.currentTarget),
      placeAt(bounds, pointer) {
        const placement = getPlacement(bounds, pointer);
        if (placement) moveImageItem(entry, placement);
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
      cutouts.discardSource(itemId);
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
          if (event.button === 2) {
            const cutout = findWorkspaceCutout(event);
            if (cutout) {
              pickCutout(event, cutout, getBoundsOnScreen(cutout.origin.bounds, event.currentTarget));
              return;
            }
            if (snapshotsInProgress.current > 0) return;
            const target = getItemElement(event.target);
            const selectedItem = items.items.find(({ item }) => item.id === target?.dataset.workspaceItem);
            if (target && selectedItem) {
              menu.startPress(event, selectedItem.item.id, target);
              if (selectedItem.kind === 'image') pickImageItem(event, selectedItem);
            } else {
              startMovingView(event);
            }
          }
        }}
        onPointerMove={(event) => {
          const hadLine = drawing.hasStartedLine();
          drawing.extend(event);
          if (!hadLine && drawing.hasStartedLine()) {
            cutouts.discard();
            if (sources.openedSourceId) sources.closeWindow();
          }
          moveViewToPointer(event);
          menu.movePress(event);
          if (event.buttons === 0) setHighlightedOutlineId(findWorkspaceCutout(event)?.id);
        }}
        onPointerUp={(event) => {
          const result = drawing.finish(event);
          if (result?.outline) captureWorkspaceCutout(result.outline);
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
            outlines: workspaceCutout ? [{
              id: workspaceCutout.id, points: workspaceCutout.origin.outline,
              pending: !workspaceCutout.isReady || workspaceCutout.isPlacing,
            }] : [],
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
        cutout: pendingCutout?.origin.kind === 'source' && pendingCutout.origin.itemId === openedSource.item.id ? pendingCutout : null,
        hasImageDrag, receiveCutout: cutouts.receive, pickCutout,
        onDrawingStarted: () => cutouts.discard(),
        discardCutout: () => cutouts.discardSource(openedSource.item.id),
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
