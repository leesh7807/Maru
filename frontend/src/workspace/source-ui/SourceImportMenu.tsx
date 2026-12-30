import { useEffect, useRef } from 'react';
import './sourceImportMenu.css';

const sourceImportHoverWidthInPixels = 52;
const sourceImportHoverHalfHeightInPixels = 54;
const sourceImportCloseDelayInMilliseconds = 150;

type SourceImportMenuProps = {
  isChoosingTab: boolean;
  shareBrowserTab: () => Promise<string | undefined>;
  onBrowserTabImported: (sourceId: string) => void;
};

export function SourceImportMenu({ isChoosingTab, shareBrowserTab, onBrowserTabImported }: SourceImportMenuProps) {
  const menu = useRef<HTMLDivElement>(null);
  const openedByPointer = useRef(false);

  async function importBrowserTab() {
    menu.current?.hidePopover();
    try {
      const sourceId = await shareBrowserTab();
      if (sourceId) onBrowserTabImported(sourceId);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'NotAllowedError')) {
        console.warn('탭 공유를 시작하지 못했어요.', error);
      }
    }
  }

  useEffect(() => {
    const importMenu = menu.current;
    if (!importMenu) return;

    let wasPointerNearTab = false;
    let closeTimeout: number | undefined;

    const cancelScheduledClose = () => {
      window.clearTimeout(closeTimeout);
      closeTimeout = undefined;
    };

    const scheduleCloseAfterPointerLeaves = () => {
      if (!openedByPointer.current || closeTimeout !== undefined) return;

      closeTimeout = window.setTimeout(() => {
        closeTimeout = undefined;
        if (importMenu.matches(':popover-open') && !importMenu.contains(document.activeElement)) {
          importMenu.hidePopover();
        }
      }, sourceImportCloseDelayInMilliseconds);
    };

    const updateMenuFromPointer = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;

      const pointerIsNearTab = event.clientX <= sourceImportHoverWidthInPixels &&
        Math.abs(event.clientY - window.innerHeight / 2) <= sourceImportHoverHalfHeightInPixels;
      const pointerEnteredTabArea = pointerIsNearTab && !wasPointerNearTab;
      wasPointerNearTab = pointerIsNearTab;

      if (pointerEnteredTabArea && event.buttons === 0 && !isChoosingTab &&
          !importMenu.matches(':popover-open') && !document.querySelector(':modal')) {
        importMenu.showPopover();
        openedByPointer.current = true;
      }

      if (pointerIsNearTab || (event.target instanceof Node && importMenu.contains(event.target))) {
        cancelScheduledClose();
      } else {
        scheduleCloseAfterPointerLeaves();
      }
    };

    const handlePointerLeavingPage = (event: PointerEvent) => {
      if (event.pointerType === 'mouse' && event.relatedTarget === null) {
        wasPointerNearTab = false;
        scheduleCloseAfterPointerLeaves();
      }
    };

    const clearPointerStateWhenMenuCloses = () => {
      if (importMenu.matches(':popover-open')) return;
      openedByPointer.current = false;
      cancelScheduledClose();
    };

    window.addEventListener('pointermove', updateMenuFromPointer);
    window.addEventListener('pointerout', handlePointerLeavingPage);
    importMenu.addEventListener('toggle', clearPointerStateWhenMenuCloses);
    return () => {
      window.removeEventListener('pointermove', updateMenuFromPointer);
      window.removeEventListener('pointerout', handlePointerLeavingPage);
      importMenu.removeEventListener('toggle', clearPointerStateWhenMenuCloses);
      cancelScheduledClose();
    };
  }, [isChoosingTab]);

  return (
    <>
      <button
        type="button"
        className="source-edge-trigger"
        aria-label="원본 가져오기"
        popoverTarget="source-import-menu"
        onClick={(event) => {
          if (event.detail > 0 && openedByPointer.current) event.preventDefault();
        }}
      />
      <div
        ref={menu}
        id="source-import-menu"
        className="source-import-menu"
        role="group"
        aria-labelledby="source-import-menu-title"
        popover="auto"
      >
        <p id="source-import-menu-title" className="source-import-menu-title">가져오기</p>
        <button
          type="button"
          disabled={isChoosingTab}
          onClick={() => void importBrowserTab()}
        >
          탭 공유
        </button>
      </div>
    </>
  );
}
