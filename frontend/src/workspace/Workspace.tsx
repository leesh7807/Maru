import { useState } from 'react';
import { SourceMarker } from '../source/SourceMarker';
import { SourceViewer } from '../source/SourceViewer';
import { BrowserTabCaptureError } from '../source/browser-tab/captureBrowserTab';
import { useBrowserTabSharing } from '../source/browser-tab/useBrowserTabSharing';
import { WorkspaceCanvas } from './WorkspaceCanvas';
import { initialWorkspaceViewport, workspacePointAtViewportPoint } from './workspaceViewport';
import { placeBrowserTabSource } from './model/sourcePlacement';
import { SourceImportMenu } from './source-import/SourceImportMenu';
import { WorkspaceSourcePlacement } from './source-import/WorkspaceSourcePlacement';
import {
  loadTemporarySourcePlacements,
  removeTemporarySourcePlacement,
  saveTemporarySourcePlacement,
} from './persistence/temporarySourceStorage';

export function Workspace() {
  const [viewport, setViewport] = useState(initialWorkspaceViewport);
  const [placements, setPlacements] = useState(loadTemporarySourcePlacements);
  const [openSourceId, setOpenSourceId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const { streams, isChoosingTab, shareBrowserTab, stopSharing } = useBrowserTabSharing();
  const openSource = placements.find((placement) => placement.id === openSourceId);

  async function openBrowserTabShare(existingSourceId?: string) {
    setMessage('');
    try {
      const sourceId = existingSourceId ?? crypto.randomUUID();
      if (!await shareBrowserTab(sourceId)) return;

      if (!existingSourceId) {
        const centerInWorkspace = workspacePointAtViewportPoint(viewport, {
          x: window.innerWidth / 2,
          y: window.innerHeight / 2,
        });
        const placement = placeBrowserTabSource(sourceId, centerInWorkspace, placements);
        setPlacements((current) => [...current, placement]);
        try {
          saveTemporarySourcePlacement(placement);
        } catch {
          setMessage('이 원본 자리를 브라우저에 저장하지 못했어요.');
        }
      }
      setOpenSourceId(sourceId);
    } catch (error) {
      if (error instanceof BrowserTabCaptureError) {
        setMessage(error.message);
      } else if (error instanceof DOMException && error.name === 'NotAllowedError') {
        setMessage('탭 공유가 취소되었거나 허용되지 않았어요.');
      } else {
        setMessage('탭 공유를 시작하지 못했어요. Chrome에서 다시 시도해 주세요.');
      }
    }
  }

  function removeSource(sourceId: string) {
    try {
      removeTemporarySourcePlacement(sourceId);
    } catch {
      setMessage('브라우저에서 이 원본 자리를 지우지 못했어요.');
      return;
    }
    stopSharing(sourceId);
    setPlacements((current) => current.filter((placement) => placement.id !== sourceId));
    setMessage('');
    setOpenSourceId(null);
  }

  return (
    <>
      <WorkspaceCanvas viewport={viewport} setViewport={setViewport}>
        {placements.map(({ id, name, positionInWorkspace }) => (
          <WorkspaceSourcePlacement
            key={id}
            positionInWorkspace={positionInWorkspace}
            onOpen={() => {
              setMessage('');
              setOpenSourceId(id);
            }}
          >
            <SourceMarker name={name} />
          </WorkspaceSourcePlacement>
        ))}
      </WorkspaceCanvas>
      <SourceImportMenu isChoosingTab={isChoosingTab} onShareBrowserTab={() => void openBrowserTabShare()} />
      {openSource ? (
        <SourceViewer
          name={openSource.name}
          stream={streams.get(openSource.id)}
          isChoosingTab={isChoosingTab}
          message={message}
          onClose={() => {
            setMessage('');
            setOpenSourceId(null);
          }}
          onShareAgain={() => void openBrowserTabShare(openSource.id)}
          onStopSharing={() => stopSharing(openSource.id)}
          onRemoveSource={() => removeSource(openSource.id)}
        />
      ) : message && (
        <div className="source-import-feedback">
          <p role="status">{message}</p>
          <button type="button" onClick={() => setMessage('')}>닫기</button>
        </div>
      )}
    </>
  );
}
