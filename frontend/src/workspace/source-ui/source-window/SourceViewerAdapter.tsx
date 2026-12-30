import type { SourceRecord } from '../../model/sourceRecord';
import { SourceVideoPreview } from './SourceVideoPreview';
import { SourceViewer } from './SourceViewer';

type SourceViewerAdapterProps = {
  record: SourceRecord;
  openingPointInView: { x: number; y: number };
  stream: MediaStream | undefined;
  onClose: () => void;
  onCloseFromKeyboard: () => void;
  onStopSharing: () => void;
};

export function SourceViewerAdapter({
  record,
  openingPointInView,
  stream,
  onClose,
  onCloseFromKeyboard,
  onStopSharing,
}: SourceViewerAdapterProps) {
  const name = record.title?.trim() || record.name;
  const content = stream ? {
    preview: <SourceVideoPreview name={name} stream={stream} />,
    actions: (
      <button type="button" className="source-stop-sharing" aria-label="공유 중지" onClick={onStopSharing}>중지</button>
    ),
  } : undefined;

  return (
    <SourceViewer
      name={name}
      openingPointInView={openingPointInView}
      onClose={onClose}
      onCloseFromKeyboard={onCloseFromKeyboard}
      content={content}
      recordContent={(
        <div className="source-record">
          <h1>{name}</h1>
          <p>공유가 끝났어요.</p>
        </div>
      )}
    />
  );
}
