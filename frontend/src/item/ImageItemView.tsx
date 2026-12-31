import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { ImageOrigin } from './model/item';
import './imageItem.css';

export function ImageItemView({ image, origin, style, name, itemId }: {
  image: Blob;
  origin: ImageOrigin;
  style: CSSProperties;
  name: string;
  itemId?: string;
}) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const nextUrl = URL.createObjectURL(image);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [image]);

  const clipPath = useMemo(() => {
    const { bounds, outline } = origin;
    const points = outline.map(({ x, y }) => {
      const percentX = (x - bounds.x) / bounds.width * 100;
      const percentY = (y - bounds.y) / bounds.height * 100;
      return `${percentX}% ${percentY}%`;
    });
    return `polygon(${points.join(', ')})`;
  }, [origin]);
  return (
    <div
      className={itemId ? 'image-item' : 'image-item image-item-drag'}
      style={style}
      data-workspace-item={itemId}
      tabIndex={itemId ? 0 : undefined}
      aria-label={itemId ? name : undefined}
      aria-hidden={itemId ? undefined : true}
      aria-keyshortcuts={itemId ? 'Delete' : undefined}
    >
      {url && <img src={url} alt={itemId ? name : ''} draggable={false} loading={itemId ? 'lazy' : undefined} style={{ clipPath }} />}
    </div>
  );
}
