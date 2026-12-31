import type { LineBounds, LineGeometry } from '../../line/mapLineCoordinates';
import type { LinePoint } from '../../line/smoothLine';

export type VideoSize = { width: number; height: number };

export function getVideoLineGeometry(
  previewBounds: LineBounds,
  videoBounds: LineBounds,
  videoSize: VideoSize,
): (LineGeometry & { toScreenPoint: (point: LinePoint) => LinePoint; scale: number }) | null {
  if (videoSize.width <= 0 || videoSize.height <= 0) return null;
  const scale = Math.min(videoBounds.width / videoSize.width, videoBounds.height / videoSize.height);
  if (scale <= 0) return null;

  const width = videoSize.width * scale;
  const height = videoSize.height * scale;
  // The video element includes any letterboxing added by object-fit: contain.
  const contentLeft = videoBounds.left + (videoBounds.width - width) / 2;
  const contentTop = videoBounds.top + (videoBounds.height - height) / 2;
  const left = Math.max(contentLeft, previewBounds.left);
  const top = Math.max(contentTop, previewBounds.top);
  const right = Math.min(contentLeft + width, previewBounds.left + previewBounds.width);
  const bottom = Math.min(contentTop + height, previewBounds.top + previewBounds.height);
  if (right <= left || bottom <= top) return null;

  return {
    bounds: { left, top, width: right - left, height: bottom - top },
    toContentPoint: ({ x, y }) => ({ x: (x - contentLeft) / scale, y: (y - contentTop) / scale }),
    toScreenPoint: ({ x, y }) => ({ x: contentLeft + x * scale, y: contentTop + y * scale }),
    scale,
  };
}
