import './source.css';

export function SourceMarker({ name, isSharing }: { name: string; isSharing: boolean }) {
  return (
    <span className="source-marker">
      {isSharing && <span className="source-live-dot" role="img" aria-label="공유 중" />}
      {name}
    </span>
  );
}
