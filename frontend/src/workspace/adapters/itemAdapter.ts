import { useState } from 'react';
import {
  createBrowserTabSourceItem,
  loadTemporarySourceItems,
  removeTemporarySourceItem,
  saveTemporarySourceItem,
  useDragImage,
  useImageItems,
} from '../../item';
import type { ImageItemWithAsset, ItemPoint, SourceItem } from '../../item';

export { ImageItemView } from '../../item';

type WorkspaceItem =
  | { kind: 'source'; item: SourceItem }
  | ({ kind: 'image' } & ImageItemWithAsset);

export function useItemAdapter(onNotice: (message: string) => void) {
  const [sourceItems, setSourceItems] = useState(loadTemporarySourceItems);
  const { imageItems, ...images } = useImageItems(onNotice);
  const drag = useDragImage();
  const items: WorkspaceItem[] = [
    ...sourceItems.map((item) => ({ kind: 'source' as const, item })),
    ...imageItems.map((entry) => ({ kind: 'image' as const, ...entry })),
  ];

  function addBrowserTabSource(sourceId: string, position: ItemPoint) {
    const source = createBrowserTabSourceItem(sourceId, position, sourceItems);
    setSourceItems((current) => [...current, source]);
    try {
      saveTemporarySourceItem(source);
    } catch (error) {
      console.warn('이 원본 자리를 브라우저에 저장하지 못했어요.', error);
    }
    return source;
  }

  function removeSource(sourceId: string) {
    try {
      removeTemporarySourceItem(sourceId);
    } catch (error) {
      console.warn('브라우저에서 이 원본 자리를 지우지 못했어요.', error);
      return false;
    }
    setSourceItems((current) => current.filter((source) => source.id !== sourceId));
    return true;
  }

  return { items, images, drag, addBrowserTabSource, removeSource };
}
