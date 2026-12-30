import { useRef } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import type { TemporarySourcePlacement } from '../model/sourcePlacement';
import './sourceImport.css';

type WorkspaceSourcePlacementProps = {
  positionInWorkspace: TemporarySourcePlacement['positionInWorkspace'];
  children: ReactNode;
  isOpen: boolean;
  onOpen: () => void;
  onRemove: () => void;
};

const secondaryClickIntervalInMilliseconds = 400;
const secondaryClickDistanceInPixels = 10;

export function WorkspaceSourcePlacement({ positionInWorkspace, children, isOpen, onOpen, onRemove }: WorkspaceSourcePlacementProps) {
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
      type="button"
      className="workspace-source-placement"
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
      {children}
    </button>
  );
}
