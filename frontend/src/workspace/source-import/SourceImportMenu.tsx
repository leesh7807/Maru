import { useRef } from 'react';
import './sourceImport.css';

type SourceImportMenuProps = {
  isChoosingTab: boolean;
  onShareBrowserTab: () => void;
};

export function SourceImportMenu({ isChoosingTab, onShareBrowserTab }: SourceImportMenuProps) {
  const menu = useRef<HTMLDivElement>(null);

  return (
    <>
      <button
        type="button"
        className="source-edge-trigger"
        aria-label="원본 가져오기"
        popoverTarget="source-import-menu"
      />
      <div ref={menu} id="source-import-menu" className="source-import-menu" popover="auto">
        <button
          type="button"
          disabled={isChoosingTab}
          onClick={() => {
            menu.current?.hidePopover();
            onShareBrowserTab();
          }}
        >
          Chrome 탭
        </button>
      </div>
    </>
  );
}
