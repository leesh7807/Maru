import type { ClippedImage, ImageBounds, ImagePoint } from '../../image';
import type { ImageOrigin } from '../../item';

export type ImageSelection = {
  id: string;
  origin: ImageOrigin;
  image: ClippedImage | null;
  isPlacing: boolean;
};

export type CapturedSelection<Origin> = {
  origin: Origin;
  outline: readonly ImagePoint[];
  bounds: ImageBounds;
  capturedAt: number;
  image: Promise<ClippedImage>;
};
