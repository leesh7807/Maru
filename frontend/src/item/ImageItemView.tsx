import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type { ImageOrigin } from './model/item';
import './imageItem.css';

export function ImageItemView({ image, origin, style, name, itemId, onRemove }: {
  image: Blob;
  origin: ImageOrigin;
  style: CSSProperties;
  name: string;
  itemId?: string;
  onRemove?: () => void;
}) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const nextUrl = URL.createObjectURL(image);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [image]);

  const { bounds, outline } = origin;
  const points = outline.map(({ x, y }) => ({
    x: (x - bounds.x) / bounds.width * 100,
    y: (y - bounds.y) / bounds.height * 100,
  }));
  const clipPath = `polygon(${points.map(({ x, y }) => `${x}% ${y}%`).join(', ')})`;
  return (
    <div
      className={itemId ? 'image-item' : 'image-item image-item-drag'}
      style={style}
      data-workspace-item={itemId}
      tabIndex={onRemove ? 0 : undefined}
      aria-label={itemId ? name : undefined}
      aria-hidden={itemId ? undefined : true}
      onKeyDown={(event) => {
        if (event.key !== 'Delete' || !onRemove) return;
        event.preventDefault();
        onRemove();
      }}
    >
      {url && <img src={url} alt={itemId ? name : ''} draggable={false} loading={itemId ? 'lazy' : undefined} style={{ clipPath }} />}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={points.map(({ x, y }) => `${x},${y}`).join(' ')} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
