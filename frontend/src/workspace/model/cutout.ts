import type { ImageOrigin } from '../item';

export type CapturedCutout = {
  origin: ImageOrigin;
  pixels: Promise<HTMLCanvasElement>;
};

export type PendingCutout = CapturedCutout & {
  id: string;
  isReady: boolean;
  isPlacing: boolean;
};
