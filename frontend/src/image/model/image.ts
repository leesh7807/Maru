export type ImagePoint = { x: number; y: number };

export type ImageBounds = ImagePoint & { width: number; height: number };

export type ClippedImage = {
  blob: Blob;
  pixelWidth: number;
  pixelHeight: number;
};
