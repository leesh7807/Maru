type VideoPoint = { x: number; y: number };

export type VideoSize = { width: number; height: number };
export type VideoBounds = VideoSize & { left: number; top: number };

export type VideoGeometry = {
  bounds: VideoBounds;
  toContentPoint: (point: VideoPoint) => VideoPoint;
  toScreenPoint: (point: VideoPoint) => VideoPoint;
  scale: number;
};
