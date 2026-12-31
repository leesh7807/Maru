import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent } from 'react';
import { useBrowserTabSharing } from '../source/browser-tab/useBrowserTabSharing';
import { createBrowserTabSourceItem } from './item/createBrowserTabSourceItem';
import type { SourceItem } from './item/sourceItem';
import { LinePreview } from './line/LinePreview';
import { useDrawLine } from './line/useDrawLine';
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
  const [view, setView] = useState(initialWorkspaceView);
  const [isMovingView, setIsMovingView] = useState(false);
  const [sourceItems, setSourceItems] = useState(loadTemporarySourceItems);
  const [openedSource, setOpenedSource] = useState<OpenedSource | null>(null);
  const { streams, isChoosingTab, shareBrowserTab, stopSharing } = useBrowserTabSharing();
  const openedSourceItem = sourceItems.find((source) => source.id === openedSource?.id);
  const line = useDrawLine((element) => {
    const bounds = element.getBoundingClientRect();
    return {
      bounds,
      toContentPoint: ({ x, y }) => toWorkspacePoint(view, { x: x - bounds.left, y: y - bounds.top }),
    };
  });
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
      if (viewDrag.current || hasLineGesture()) return;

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
  }, [hasLineGesture]);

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
          if (viewDrag.current || hasLineGesture()) return;
          if (event.button === 0) line.startLine(event);
          if (event.button === 2) startMovingView(event);
        }}
        onPointerMove={(event) => {
          line.extendLine(event);
          moveViewToPointer(event);
        }}
        onPointerUp={(event) => {
          line.finishLine(event);
          moveViewToPointer(event);
          stopMovingView(event);
        }}
        onPointerCancel={cancelPointerGesture}
        onLostPointerCapture={cancelPointerGesture}
      >
        <div className="workspace-plane">
          {sourceItems.map((source) => (
            <SourceButton
              key={source.id}
              id={getSourceButtonId(source.id)}
              positionInWorkspace={source.positionInWorkspace}
              name={source.name}
              isOpen={openedSource?.id === source.id}
              isSharing={streams.has(source.id)}
              onOpen={() => openSource(source)}
              onRemove={() => removeSource(source.id)}
            />
          ))}
          <LinePreview linePoints={line.linePoints} closedOutline={line.closedOutline} />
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
          onClose={closeSourceViewer}
          onCloseFromKeyboard={closeSourceViewerFromKeyboard}
          onStopSharing={() => stopSharing(openedSourceItem.id)}
        />
      )}
    </>
  );
}
