import { useRef } from 'react';
import type { MouseEvent } from 'react';
import type { SourceRecord } from '../model/sourceRecord';
import './sourceOpenButton.css';

type SourceOpenButtonProps = {
  id: string;
  positionInWorkspace: SourceRecord['positionInWorkspace'];
  name: string;
  isOpen: boolean;
  isSharing: boolean;
  onOpen: () => void;
  onRemove: () => void;
};

const secondaryClickIntervalInMilliseconds = 400;
const secondaryClickDistanceInPixels = 10;

export function SourceOpenButton({ id, positionInWorkspace, name, isOpen, isSharing, onOpen, onRemove }: SourceOpenButtonProps) {
  const previousSecondaryClick = useRef<{ x: number; y: number; time: number } | null>(null);

  function removeOnRepeatedSecondaryClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.button !== 2) return;
    const { clientX: x, clientY: y, timeStamp: time } = event;
    const previous = previousSecondaryClick.current;
    if (previous && time - previous.time <= secondaryClickIntervalInMilliseconds &&
        Math.hypot(x - previous.x, y - previous.y) <= secondaryClickDistanceInPixels) {
      previousSecondaryClick.current = null;
      onRemove();
    } else {
      previousSecondaryClick.current = { x, y, time };
    }
  }

  return (
    <button
      id={id}
      type="button"
      className="source-open-button"
      style={{ left: positionInWorkspace.x, top: positionInWorkspace.y }}
      aria-haspopup="dialog"
      aria-expanded={isOpen}
      aria-controls={isOpen ? 'source-viewer' : undefined}
      aria-keyshortcuts="Delete"
      onClick={onOpen}
      onAuxClick={removeOnRepeatedSecondaryClick}
      onKeyDown={(event) => {
        if (event.key !== 'Delete') return;
        event.preventDefault();
        onRemove();
      }}
    >
      <span className="source-label">
        {isSharing && <span className="source-live-dot" role="img" aria-label="공유 중" />}
        {name}
      </span>
    </button>
  );
}
