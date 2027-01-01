import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { ImageOrigin } from './model/item';
import './imageItem.css';

export function ImageItemView({ image, origin, style, name, itemId }: {
  image: Blob | HTMLCanvasElement;
  origin: ImageOrigin;
  style: CSSProperties;
  name: string;
  itemId?: string;
}) {
  const [url, setUrl] = useState<string>();
  const previewCanvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!(image instanceof Blob)) return;
    const nextUrl = URL.createObjectURL(image);
    setUrl(nextUrl);
    return () => URL.revokeObjectURL(nextUrl);
  }, [image]);
  useLayoutEffect(() => {
    if (!(image instanceof Blob)) previewCanvas.current?.getContext('2d')?.drawImage(image, 0, 0);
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
      {image instanceof Blob
        ? url && <img src={url} alt={itemId ? name : ''} draggable={false} loading={itemId ? 'lazy' : undefined} style={{ clipPath }} />
        : <canvas ref={previewCanvas} width={image.width} height={image.height} style={{ clipPath }} />}
    </div>
  );
}
