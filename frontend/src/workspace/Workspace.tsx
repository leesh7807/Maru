import { useCallback, useState } from 'react';
import { useBrowserTabSharing } from '../source/browser-tab/useBrowserTabSharing';
import { Canvas } from './canvas/Canvas';
import { initialCanvasOffsetAndScale, toViewPoint, toWorkspacePoint } from './canvas/canvasCoordinates';
import { createBrowserTabSourceRecord } from './model/sourceRecord';
import type { SourceRecord } from './model/sourceRecord';
import {
  loadTemporarySourceRecords,
  removeTemporarySourceRecord,
  saveTemporarySourceRecord,
} from './persistence/temporarySourceStorage';
import { SourceImportMenu } from './source-ui/SourceImportMenu';
import { SourceOpenButton } from './source-ui/SourceOpenButton';
import { SourceViewerAdapter } from './source-ui/source-window/SourceViewerAdapter';
import './workspace.css';

type OpenedSource = {
  id: string;
  openingPointInView: { x: number; y: number };
};

function getSourceOpenButtonId(sourceId: string) {
  return `source-open-button-${sourceId}`;
}

export function Workspace() {
  const [offsetAndScale, setOffsetAndScale] = useState(initialCanvasOffsetAndScale);
  const [sourceRecords, setSourceRecords] = useState(loadTemporarySourceRecords);
  const [openedSource, setOpenedSource] = useState<OpenedSource | null>(null);
  const { streams, isChoosingTab, shareBrowserTab, stopSharing } = useBrowserTabSharing();
  const openedSourceRecord = sourceRecords.find((record) => record.id === openedSource?.id);
  const closeSourceViewer = useCallback(() => setOpenedSource(null), []);
  const closeSourceViewerFromKeyboard = useCallback(() => {
    closeSourceViewer();
    if (!openedSource) return;
    const buttonId = getSourceOpenButtonId(openedSource.id);
    window.requestAnimationFrame(() => document.getElementById(buttonId)?.focus({ preventScroll: true }));
  }, [closeSourceViewer, openedSource]);

  function openSource(record: SourceRecord) {
    setOpenedSource({
      id: record.id,
      openingPointInView: toViewPoint(offsetAndScale, record.positionInWorkspace),
    });
  }

  function addBrowserTabSource(sourceId: string) {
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
      <Canvas offsetAndScale={offsetAndScale} setOffsetAndScale={setOffsetAndScale}>
        {sourceRecords.map((record) => (
          <SourceOpenButton
            key={record.id}
            id={getSourceOpenButtonId(record.id)}
            positionInWorkspace={record.positionInWorkspace}
            name={record.name}
            isOpen={openedSource?.id === record.id}
            isSharing={streams.has(record.id)}
            onOpen={() => openSource(record)}
            onRemove={() => removeSource(record.id)}
          />
        ))}
      </Canvas>
      <SourceImportMenu
        isChoosingTab={isChoosingTab}
        shareBrowserTab={shareBrowserTab}
        onBrowserTabImported={addBrowserTabSource}
      />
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
