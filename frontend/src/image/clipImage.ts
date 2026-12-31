import type { ClipImageRequest, ClippedImage, ImageBounds, ImagePoint } from './model/image';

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
  clipBounds,
  pixelsPerUnit = 1,
}: ClipImageRequest): Promise<ClippedImage> {
  const image = document.createElement('canvas');
  const outputScale = Math.min(pixelsPerUnit, Math.sqrt(maximumCapturePixels / (clipBounds.width * clipBounds.height)));
  image.width = Math.max(1, Math.ceil(clipBounds.width * outputScale));
  image.height = Math.max(1, Math.ceil(clipBounds.height * outputScale));
  const context = image.getContext('2d');
  if (!context) throw new Error('조각을 그릴 수 없어요.');

  context.scale(image.width / clipBounds.width, image.height / clipBounds.height);
  context.translate(-clipBounds.x, -clipBounds.y);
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
