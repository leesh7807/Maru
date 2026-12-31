import type { ClippedImage } from '../../image';
import type { ImageOrigin } from '../../item';

export type ImageSelection = {
  id: string;
  origin: ImageOrigin;
  image: ClippedImage | null;
  isPlacing: boolean;
};
