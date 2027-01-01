import { encodeImage } from '../../image';

export function prepareCutoutImage(pixels: HTMLCanvasElement) {
  return encodeImage(pixels);
}
