import { useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import type { ImageOrigin, ItemBounds, ItemPoint } from './model/item';
import './imageItem.css';

function getPaperEdge(outline: readonly ItemPoint[], bounds: ItemBounds) {
  const detail = Math.max(0.7, Math.min(2.5, Math.max(bounds.width, bounds.height) / 350));
  const signedArea = outline.reduce((sum, point, index) => {
    const next = outline[(index + 1) % outline.length];
    return sum + (point.x - bounds.x) * (next.y - point.y) - (point.y - bounds.y) * (next.x - point.x);
  }, 0);
  const outward = signedArea < 0 ? -1 : 1;
  const edge: ItemPoint[] = [];

  for (let index = 0; index < outline.length; index++) {
    const point = outline[index];
    const next = outline[(index + 1) % outline.length];
    const dx = next.x - point.x;
    const dy = next.y - point.y;
    const length = Math.hypot(dx, dy);
    const steps = Math.ceil(length / (detail * 4));
    edge.push(point);

    for (let step = 1; step < steps; step++) {
      const variation = ((index * 37 + step * 61) % 13) / 12;
      const progress = (step + (variation - 0.5) * 0.45) / steps;
      const offset = detail * (0.25 + variation) * outward;
      edge.push({
        x: point.x + dx * progress + dy / length * offset,
        y: point.y + dy * progress - dx / length * offset,
      });
    }
  }
  return edge;
}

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

  const { clipPath, paperEdgePoints } = useMemo(() => {
    const { bounds, outline } = origin;
    const toPercent = ({ x, y }: ItemPoint) => ({
      x: (x - bounds.x) / bounds.width * 100,
      y: (y - bounds.y) / bounds.height * 100,
    });
    const toSvgPoints = (points: readonly ItemPoint[]) => points.map(({ x, y }) => `${x},${y}`).join(' ');
    const points = outline.map(toPercent);
    return {
      clipPath: `polygon(${points.map(({ x, y }) => `${x}% ${y}%`).join(', ')})`,
      paperEdgePoints: toSvgPoints(getPaperEdge(outline, bounds).map(toPercent)),
    };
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
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="image-item-paper-edge" points={paperEdgePoints} vectorEffect="non-scaling-stroke" />
        <polygon className="image-item-outline" points={paperEdgePoints} vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
