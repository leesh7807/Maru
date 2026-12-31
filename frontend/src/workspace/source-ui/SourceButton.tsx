import type { SourceItem } from '../../item';
import './sourceButton.css';

type SourceButtonProps = {
  id: string;
  sourceId: string;
  positionInWorkspace: SourceItem['placement'];
  name: string;
  isOpen: boolean;
  isSharing: boolean;
  onOpen: () => void;
};

export function SourceButton({ id, sourceId, positionInWorkspace, name, isOpen, isSharing, onOpen }: SourceButtonProps) {
  return (
    <button
      id={id}
      type="button"
      className="source-button"
      data-workspace-item={sourceId}
      style={{ left: positionInWorkspace.x, top: positionInWorkspace.y }}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-controls={isOpen ? 'source-viewer' : undefined}
      aria-keyshortcuts="Delete"
      onClick={onOpen}
    >
      <span className="source-label">
        {isSharing && <span className="source-live-dot" role="img" aria-label="공유 중" />}
        {name}
      </span>
    </button>
  );
}
