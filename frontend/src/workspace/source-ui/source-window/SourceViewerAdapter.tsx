import type { SourceItem } from '../../item/sourceItem';
import { SourceVideoPreview } from './SourceVideoPreview';
import type { VideoCutouts } from './SourceVideoPreview';
import { SourceViewer } from './SourceViewer';

type SourceViewerAdapterProps = {
  source: SourceItem;
  openingPointInView: { x: number; y: number };
  stream: MediaStream | undefined;
  videoCutouts: VideoCutouts;
  onClose: () => void;
  onCloseFromKeyboard: () => void;
  onStopSharing: () => void;
};

export function SourceViewerAdapter({
  source,
  openingPointInView,
  stream,
  videoCutouts,
  onClose,
  onCloseFromKeyboard,
  onStopSharing,
}: SourceViewerAdapterProps) {
  const name = source.title?.trim() || source.name;
  const content = stream ? {
    preview: <SourceVideoPreview sourceId={source.id} name={name} stream={stream} videoCutouts={videoCutouts} />,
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
