import type { ReactNode } from 'react';
import type { TemporarySourcePlacement } from '../model/sourcePlacement';
import './sourceImport.css';

type WorkspaceSourcePlacementProps = {
  positionInWorkspace: TemporarySourcePlacement['positionInWorkspace'];
  children: ReactNode;
  onOpen: () => void;
};

export function WorkspaceSourcePlacement({ positionInWorkspace, children, onOpen }: WorkspaceSourcePlacementProps) {
  return (
    <button
      type="button"
      className="workspace-source-placement"
      style={{ left: positionInWorkspace.x, top: positionInWorkspace.y }}
      aria-haspopup="dialog"
      onClick={onOpen}
    >
      {children}
    </button>
  );
}
