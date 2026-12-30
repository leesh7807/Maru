import { useEffect, useRef } from 'react';
import './source.css';

type SourceViewerProps = {
  name: string;
  stream: MediaStream | undefined;
  isChoosingTab: boolean;
  message: string;
  onClose: () => void;
  onShareAgain: () => void;
  onStopSharing: () => void;
  onRemoveSource: () => void;
};

export function SourceViewer({
  name,
  stream,
  isChoosingTab,
  message,
  onClose,
  onShareAgain,
  onStopSharing,
  onRemoveSource,
}: SourceViewerProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) return;

    video.srcObject = stream;
    return () => { video.srcObject = null; };
  }, [stream]);

  function closeViewer() {
    dialogRef.current?.close();
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      className="source-viewer"
      aria-labelledby="source-viewer-title"
      onCancel={(event) => {
        event.preventDefault();
        closeViewer();
      }}
    >
      <header className="source-viewer-header">
        <h1 id="source-viewer-title">{name}</h1>
        <div className="source-viewer-actions">
          {stream && <button type="button" onClick={onStopSharing}>공유 종료</button>}
          <button type="button" onClick={closeViewer}>닫기</button>
        </div>
      </header>
      <div className="source-viewer-panels">
        <section className="source-preview" aria-label="원본">
          {stream ? (
            <video ref={videoRef} aria-label={name} autoPlay muted playsInline />
          ) : (
            <div className="source-preview-empty">
              <p>탭 공유가 종료되었어요.</p>
              <button type="button" disabled={isChoosingTab} onClick={onShareAgain}>
                {isChoosingTab ? '탭 선택 중' : '다시 공유'}
              </button>
              <button type="button" disabled={isChoosingTab} onClick={onRemoveSource}>원본 자리 지우기</button>
            </div>
          )}
          {message && <p className="source-preview-feedback" role="status">{message}</p>}
        </section>
        <section className="source-excerpts" aria-label="발췌 조각" />
      </div>
    </dialog>
  );
}
