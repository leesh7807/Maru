import { useCallback, useState } from 'react';
import { SourceMarker } from '../source/SourceMarker';
import { SourceViewer } from '../source/SourceViewer';
import { useBrowserTabSharing } from '../source/browser-tab/useBrowserTabSharing';
import { WorkspaceCanvas } from './WorkspaceCanvas';
import { initialWorkspaceViewport, viewportPointAtWorkspacePoint, workspacePointAtViewportPoint } from './workspaceViewport';
import { placeBrowserTabSource } from './model/sourcePlacement';
import type { TemporarySourcePlacement } from './model/sourcePlacement';
import { SourceImportMenu } from './source-import/SourceImportMenu';
import { WorkspaceSourcePlacement } from './source-import/WorkspaceSourcePlacement';
import {
  loadTemporarySourcePlacements,
  removeTemporarySourcePlacement,
  saveTemporarySourcePlacement,
} from './persistence/temporarySourceStorage';

type OpenedSource = {
  id: string;
  openingPointInViewport: { x: number; y: number };
};

export function Workspace() {
  const [viewport, setViewport] = useState(initialWorkspaceViewport);
  const [placements, setPlacements] = useState(loadTemporarySourcePlacements);
  const [openedSource, setOpenedSource] = useState<OpenedSource | null>(null);
  const { streams, isChoosingTab, shareBrowserTab, stopSharing } = useBrowserTabSharing();
  const openSource = placements.find((placement) => placement.id === openedSource?.id);
  const openStream = openSource && streams.get(openSource.id);
  const closeSourceViewer = useCallback(() => setOpenedSource(null), []);

  function openSourceAtPlacement(placement: TemporarySourcePlacement) {
    setOpenedSource({
      id: placement.id,
      openingPointInViewport: viewportPointAtWorkspacePoint(viewport, placement.positionInWorkspace),
    });
  }

  async function openBrowserTabShare() {
    try {
      const sourceId = crypto.randomUUID();
      if (!await shareBrowserTab(sourceId)) return;

      const centerInWorkspace = workspacePointAtViewportPoint(viewport, {
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      });
      const placement = placeBrowserTabSource(sourceId, centerInWorkspace, placements);
      setPlacements((current) => [...current, placement]);
      try {
        saveTemporarySourcePlacement(placement);
      } catch (error) {
        console.warn('이 원본 자리를 브라우저에 저장하지 못했어요.', error);
      }
      openSourceAtPlacement(placement);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotAllowedError')) {
        console.warn('탭 공유를 시작하지 못했어요.', error);
      }
    }
  }

  function removeSource(sourceId: string) {
    if (isChoosingTab) return;
    try {
      removeTemporarySourcePlacement(sourceId);
    } catch (error) {
      console.warn('브라우저에서 이 원본 자리를 지우지 못했어요.', error);
      return;
    }
    stopSharing(sourceId);
    setPlacements((current) => current.filter((placement) => placement.id !== sourceId));
    setOpenedSource((current) => current?.id === sourceId ? null : current);
  }

  return (
    <>
      <WorkspaceCanvas viewport={viewport} setViewport={setViewport}>
        {placements.map((placement) => (
          <WorkspaceSourcePlacement
            key={placement.id}
            positionInWorkspace={placement.positionInWorkspace}
            isOpen={openSource?.id === placement.id}
            onOpen={() => openSourceAtPlacement(placement)}
            onRemove={() => removeSource(placement.id)}
          >
            <SourceMarker name={placement.name} isSharing={streams.has(placement.id)} />
          </WorkspaceSourcePlacement>
        ))}
      </WorkspaceCanvas>
      <SourceImportMenu isChoosingTab={isChoosingTab} onShareBrowserTab={() => void openBrowserTabShare()} />
      {openSource && openedSource && (
        <SourceViewer
          key={openSource.id}
          name={openSource.title?.trim() || openSource.name}
          openingPointInViewport={openedSource.openingPointInViewport}
          stream={openStream}
          onClose={closeSourceViewer}
          onStopSharing={() => stopSharing(openSource.id)}
        />
      )}
    </>
  );
}
