import type { ClippedImage, ImageBounds, ImagePoint } from './model/image';

const maximumCapturePixels = 4096 ** 2;

export function getOutlineBounds(outline: readonly ImagePoint[]): ImageBounds {
  const first = outline[0];
  let left = first.x;
  let top = first.y;
  let right = first.x;
  let bottom = first.y;
  for (const point of outline) {
    left = Math.min(left, point.x);
    top = Math.min(top, point.y);
    right = Math.max(right, point.x);
    bottom = Math.max(bottom, point.y);
  }
  return { x: left, y: top, width: right - left, height: bottom - top };
}

function getRegionPath(outline: readonly ImagePoint[]) {
  const path = new Path2D();
  path.moveTo(outline[0].x, outline[0].y);
  for (const point of outline.slice(1)) path.lineTo(point.x, point.y);
  path.closePath();
  return path;
}

export async function clipImage({
  source,
  sourceBounds,
  outline,
  region,
  scale = 1,
}: {
  source: CanvasImageSource;
  sourceBounds: ImageBounds;
  outline: readonly ImagePoint[];
  region: ImageBounds;
  scale?: number;
}): Promise<ClippedImage> {
  const image = document.createElement('canvas');
  const outputScale = Math.min(scale, Math.sqrt(maximumCapturePixels / (region.width * region.height)));
  image.width = Math.max(1, Math.ceil(region.width * outputScale));
  image.height = Math.max(1, Math.ceil(region.height * outputScale));
  const context = image.getContext('2d');
  if (!context) throw new Error('조각을 그릴 수 없어요.');

  context.scale(image.width / region.width, image.height / region.height);
  context.translate(-region.x, -region.y);
  context.clip(getRegionPath(outline));
  context.drawImage(source, sourceBounds.x, sourceBounds.y, sourceBounds.width, sourceBounds.height);

  const blob = await new Promise<Blob>((resolve, reject) => {
    image.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('조각을 이미지로 변환하지 못했어요.'));
    }, 'image/png');
  });
  return { blob, pixelWidth: image.width, pixelHeight: image.height };
}
