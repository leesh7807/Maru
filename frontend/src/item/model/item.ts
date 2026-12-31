export type ItemPoint = { x: number; y: number };

export type ItemBounds = ItemPoint & { width: number; height: number };

export type ImageSourceOrigin =
  | { kind: 'workspace'; itemIds: readonly string[] }
  | { kind: 'source'; itemId: string; name: string; frameWidth: number; frameHeight: number };

export type ImageOrigin = ImageSourceOrigin & {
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

export type SourceItem = {
  id: string;
  kind: 'source';
  sourceKind: 'browser-tab';
  name: string;
  title?: string;
  placement: ItemPoint;
};

export const defaultBrowserTabSourceName = '브라우저 탭';

export type Item = ImageItem | SourceItem;

export type ImageItemWithAsset = { item: ImageItem; image: Blob };
