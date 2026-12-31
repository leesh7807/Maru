import { captureRegion, getRegionBounds } from './captureRegion';
import { containsOutlinePoint } from './item/cutout';
import type { ItemBounds, ItemPoint } from './item/imageItem';
import { toViewPoint, toWorkspacePoint } from './navigateWorkspace';
import type { WorkspaceView } from './navigateWorkspace';

function crossesRect(a: ItemPoint, b: ItemPoint, rect: DOMRect) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return (dx !== 0 && [rect.left, rect.right].some((x) => {
    const t = (x - a.x) / dx;
    const y = a.y + t * dy;
    return t >= 0 && t <= 1 && y >= rect.top && y <= rect.bottom;
  })) || (dy !== 0 && [rect.top, rect.bottom].some((y) => {
    const t = (y - a.y) / dy;
    const x = a.x + t * dx;
    return t >= 0 && t <= 1 && x >= rect.left && x <= rect.right;
  }));
}

export function captureWorkspace(workspace: HTMLElement, view: WorkspaceView, outline: readonly ItemPoint[], region: ItemBounds) {
  const bounds = workspace.getBoundingClientRect();
  const outlineOnScreen = outline.map((point) => {
    const mapped = toViewPoint(view, point);
    return { x: mapped.x + bounds.left, y: mapped.y + bounds.top };
  });
  const areaOnScreen = getRegionBounds(outlineOnScreen);
  const items = Array.from(workspace.querySelectorAll<HTMLElement>('[data-workspace-item]'));
  const nearbyItems = new Set(items.filter((element) => {
    if (getComputedStyle(element).visibility === 'hidden') return false;
    const rect = element.getBoundingClientRect();
    return rect.right >= areaOnScreen.x && rect.left <= areaOnScreen.x + areaOnScreen.width
      && rect.bottom >= areaOnScreen.y && rect.top <= areaOnScreen.y + areaOnScreen.height;
  }));
  const itemIds = [...nearbyItems].filter((element) => {
    const rect = element.getBoundingClientRect();
    return containsOutlinePoint(outlineOnScreen, { x: rect.left, y: rect.top }) || outlineOnScreen.some((point, index) => (
      (point.x >= rect.left && point.x <= rect.right && point.y >= rect.top && point.y <= rect.bottom)
      || crossesRect(point, outlineOnScreen[(index + 1) % outlineOnScreen.length], rect)
    ));
  }).map((item) => item.getAttribute('data-workspace-item') ?? '').filter(Boolean);

  const image = import('html-to-image').then(({ toCanvas }) => toCanvas(workspace, {
    pixelRatio: 1,
    skipFonts: true,
    filter: (node) => {
      if (!(node instanceof Element)) return true;
      if (node.matches('.line-preview, [popover]')) return false;
      return !node.hasAttribute('data-workspace-item') || nearbyItems.has(node as HTMLElement);
    },
  })).then((snapshot) => captureRegion({
    source: snapshot,
    sourceBounds: {
      ...toWorkspacePoint(view, { x: 0, y: 0 }),
      width: bounds.width / view.scale,
      height: bounds.height / view.scale,
    },
    outline,
    region,
    scale: view.scale,
  }));

  return { image, itemIds };
}
