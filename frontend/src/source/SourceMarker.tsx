import './source.css';

export function SourceMarker({ name }: { name: string }) {
  return <span className="source-marker">{name}</span>;
}
