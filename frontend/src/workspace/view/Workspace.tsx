import { useCallback, useState } from 'react';
import { createBrowserTabSourceRecord } from '../model/sourceRecord';
import type { SourceRecord } from '../model/sourceRecord';
import {
  loadTemporarySourceRecords,
  removeTemporarySourceRecord,
  saveTemporarySourceRecord,
} from '../persistence/temporarySourceStorage';
import { useBrowserTabSharing } from '../source/browser-tab/useBrowserTabSharing';
import { SourceImportMenu } from './SourceImportMenu';
import { SourceMarker } from './SourceMarker';
import { WorkSurface } from './WorkSurface';
import { initialWorkSurfaceOffsetAndScale, toViewPoint, toWorkspacePoint } from './workSurfaceCoordinates';
import { SourceViewerAdapter } from './source-viewer/SourceViewerAdapter';
import './workspace.css';

type OpenedSource = {
  id: string;
  openingPointInView: { x: number; y: number };
};

function getSourceMarkerId(sourceId: string) {
  return `source-marker-${sourceId}`;
}

export function Workspace() {
  const [offsetAndScale, setOffsetAndScale] = useState(initialWorkSurfaceOffsetAndScale);
  const [sourceRecords, setSourceRecords] = useState(loadTemporarySourceRecords);
  const [openedSource, setOpenedSource] = useState<OpenedSource | null>(null);
  const { streams, isChoosingTab, shareBrowserTab, stopSharing } = useBrowserTabSharing();
  const openedSourceRecord = sourceRecords.find((record) => record.id === openedSource?.id);
  const closeSourceViewer = useCallback(() => setOpenedSource(null), []);
  const closeSourceViewerFromKeyboard = useCallback(() => {
    closeSourceViewer();
    if (!openedSource) return;
    const markerId = getSourceMarkerId(openedSource.id);
    window.requestAnimationFrame(() => document.getElementById(markerId)?.focus({ preventScroll: true }));
  }, [closeSourceViewer, openedSource]);

  function openSource(record: SourceRecord) {
    setOpenedSource({
      id: record.id,
      openingPointInView: toViewPoint(offsetAndScale, record.positionInWorkspace),
    });
  }

  async function openBrowserTabShare() {
    try {
      const sourceId = crypto.randomUUID();
      if (!await shareBrowserTab(sourceId)) return;

      const centerInWorkspace = toWorkspacePoint(offsetAndScale, {
        x: window.innerWidth / 2,
        y: window.innerHeight / 2,
      });
      const record = createBrowserTabSourceRecord(sourceId, centerInWorkspace, sourceRecords);
      setSourceRecords((current) => [...current, record]);
      try {
        saveTemporarySourceRecord(record);
      } catch (error) {
        console.warn('이 원본 자리를 브라우저에 저장하지 못했어요.', error);
      }
      openSource(record);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotAllowedError')) {
        console.warn('탭 공유를 시작하지 못했어요.', error);
      }
    }
  }

  function removeSource(sourceId: string) {
    if (isChoosingTab) return;
    try {
      removeTemporarySourceRecord(sourceId);
    } catch (error) {
      console.warn('브라우저에서 이 원본 자리를 지우지 못했어요.', error);
      return;
    }
    stopSharing(sourceId);
    setSourceRecords((current) => current.filter((record) => record.id !== sourceId));
    setOpenedSource((current) => current?.id === sourceId ? null : current);
  }

  return (
    <>
      <WorkSurface offsetAndScale={offsetAndScale} setOffsetAndScale={setOffsetAndScale}>
        {sourceRecords.map((record) => (
          <SourceMarker
            key={record.id}
            id={getSourceMarkerId(record.id)}
            positionInWorkspace={record.positionInWorkspace}
            name={record.name}
            isOpen={openedSource?.id === record.id}
            isSharing={streams.has(record.id)}
            onOpen={() => openSource(record)}
            onRemove={() => removeSource(record.id)}
          />
        ))}
      </WorkSurface>
      <SourceImportMenu isChoosingTab={isChoosingTab} onShareBrowserTab={() => void openBrowserTabShare()} />
      {openedSourceRecord && openedSource && (
        <SourceViewerAdapter
          key={openedSourceRecord.id}
          record={openedSourceRecord}
          openingPointInView={openedSource.openingPointInView}
          stream={streams.get(openedSourceRecord.id)}
          onClose={closeSourceViewer}
          onCloseFromKeyboard={closeSourceViewerFromKeyboard}
          onStopSharing={() => stopSharing(openedSourceRecord.id)}
        />
      )}
    </>
  );
}
