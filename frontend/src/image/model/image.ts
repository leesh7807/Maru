export type ImagePoint = { x: number; y: number };

export type ImageBounds = ImagePoint & { width: number; height: number };

export interface ClipPixelsRequest {
  source: CanvasImageSource;
  /** The source, outline, and crop bounds share the same coordinate space. */
  sourceBounds: ImageBounds;
  outline: readonly ImagePoint[];
  clipBounds: ImageBounds;
  /** Output pixels per coordinate unit. Defaults to one. */
  pixelsPerUnit?: number;
}

export type EncodedImage = {
  blob: Blob;
  pixelWidth: number;
  pixelHeight: number;
};
