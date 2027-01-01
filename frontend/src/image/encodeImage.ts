import type { EncodedImage } from './model/image';

export async function encodeImage(pixels: HTMLCanvasElement): Promise<EncodedImage> {
  const { width: pixelWidth, height: pixelHeight } = pixels;
  const blob = await new Promise<Blob>((resolve, reject) => {
    pixels.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error('조각을 이미지로 변환하지 못했어요.'));
    }, 'image/png');
  });
  return { blob, pixelWidth, pixelHeight };
}
