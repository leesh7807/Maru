export type ItemPoint = { x: number; y: number };

export type ItemBounds = ItemPoint & { width: number; height: number };

export type ImageOrigin = (
  | { kind: 'workspace'; itemIds: readonly string[] }
  | { kind: 'source'; itemId: string; name: string; frameWidth: number; frameHeight: number }
) & {
  outline: readonly ItemPoint[];
  bounds: ItemBounds;
  capturedAt: number;
};

export type ImageItem = {
  id: string;
  kind: 'image';
  name: string;
  placement: ItemBounds;
  cover: { assetId: string; pixelWidth: number; pixelHeight: number };
  origin: ImageOrigin;
  order: number;
};

export type ItemImage = {
  blob: Blob;
  pixelWidth: number;
  pixelHeight: number;
};

export type ImageItemWithAsset = { item: ImageItem; image: Blob };
