type TabCaptureController = {
  setFocusBehavior(behavior: 'focus-capturing-application'): void;
};

type BrowserTabCaptureOptions = DisplayMediaStreamOptions & {
  controller?: TabCaptureController;
  monitorTypeSurfaces: 'exclude';
  selfBrowserSurface: 'exclude';
  surfaceSwitching: 'exclude';
};

export class BrowserTabCaptureError extends Error {}

export function stopBrowserTabStream(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}

export async function captureBrowserTab() {
  const mediaDevices = navigator.mediaDevices;
  if (!mediaDevices?.getDisplayMedia) {
    throw new BrowserTabCaptureError('Chrome에서 탭을 공유할 수 있는 주소로 마루를 열어 주세요.');
  }

  const { CaptureController } = window as Window & { CaptureController?: new () => TabCaptureController };
  const options: BrowserTabCaptureOptions = {
    video: { displaySurface: 'browser' },
    audio: false,
    monitorTypeSurfaces: 'exclude',
    selfBrowserSurface: 'exclude',
    surfaceSwitching: 'exclude',
  };
  if (typeof CaptureController?.prototype.setFocusBehavior === 'function') {
    options.controller = new CaptureController();
    options.controller.setFocusBehavior('focus-capturing-application');
  }

  const stream = await mediaDevices.getDisplayMedia(options);
  const [track] = stream.getVideoTracks();
  if (!track || track.readyState !== 'live' || track.getSettings().displaySurface !== 'browser') {
    stopBrowserTabStream(stream);
    throw new BrowserTabCaptureError('공유 선택창에서 Chrome 탭을 골라 주세요.');
  }

  return { stream, track };
}
