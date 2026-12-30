import './sourceLabel.css';

export function SourceLabel({ name, isSharing }: { name: string; isSharing: boolean }) {
  return (
    <span className="source-label">
      {isSharing && <span className="source-live-dot" role="img" aria-label="공유 중" />}
      {name}
    </span>
  );
}
