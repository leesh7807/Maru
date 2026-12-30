import { useEffect, useRef, useState } from 'react';
import { captureBrowserTab, stopBrowserTabStream } from './captureBrowserTab';

export function useBrowserTabSharing() {
  const [streams, setStreams] = useState<ReadonlyMap<string, MediaStream>>(() => new Map());
  const [isChoosingTab, setIsChoosingTab] = useState(false);
  const pendingRequest = useRef(false);
  const sessionCleanups = useRef(new Map<string, () => void>());
  const lifetime = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const cleanups = sessionCleanups.current;
    lifetime.current = controller;
    return () => {
      controller.abort();
      for (const cleanUp of cleanups.values()) cleanUp();
      cleanups.clear();
    };
  }, []);

  function stopSharing(sourceId: string) {
    const cleanUp = sessionCleanups.current.get(sourceId);
    if (!cleanUp) return;

    sessionCleanups.current.delete(sourceId);
    cleanUp();
    setStreams((current) => {
      const next = new Map(current);
      next.delete(sourceId);
      return next;
    });
  }

  async function shareBrowserTab(): Promise<string | undefined> {
    const signal = lifetime.current?.signal;
    if (!signal || signal.aborted || pendingRequest.current) return;

    pendingRequest.current = true;
    setIsChoosingTab(true);
    try {
      const sourceId = crypto.randomUUID();
      const { stream, track } = await captureBrowserTab();
      if (signal.aborted) {
        stopBrowserTabStream(stream);
        return;
      }

      const onShareEnded = () => stopSharing(sourceId);
      track.addEventListener('ended', onShareEnded, { once: true });
      sessionCleanups.current.set(sourceId, () => {
        track.removeEventListener('ended', onShareEnded);
        stopBrowserTabStream(stream);
      });
      setStreams((current) => new Map(current).set(sourceId, stream));
      return sourceId;
    } finally {
      pendingRequest.current = false;
      if (!signal.aborted) setIsChoosingTab(false);
    }
  }

  return { streams, isChoosingTab, shareBrowserTab, stopSharing };
}
