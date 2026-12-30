export type LinePoint = { x: number; y: number };

export type LineSmoothingOptions = {
  /** Time for the trailing line to cover half the remaining distance. Zero disables smoothing. */
  followHalfLifeInMilliseconds?: number;
};

const defaultFollowHalfLifeInMilliseconds = 24;
const snapDistanceInPixels = 0.5;

export function resolveFollowHalfLifeInMilliseconds(options?: LineSmoothingOptions) {
  const { followHalfLifeInMilliseconds = defaultFollowHalfLifeInMilliseconds } = options ?? {};
  return Number.isFinite(followHalfLifeInMilliseconds) && followHalfLifeInMilliseconds >= 0
    ? followHalfLifeInMilliseconds
    : defaultFollowHalfLifeInMilliseconds;
}

export function moveLinePointTowardPointer({
  linePointOnScreen,
  pointerOnScreen,
  elapsedInMilliseconds,
  followHalfLifeInMilliseconds,
}: {
  linePointOnScreen: LinePoint;
  pointerOnScreen: LinePoint;
  elapsedInMilliseconds: number;
  followHalfLifeInMilliseconds: number;
}): LinePoint {
  if (followHalfLifeInMilliseconds === 0) return pointerOnScreen;

  const deltaX = linePointOnScreen.x - pointerOnScreen.x;
  const deltaY = linePointOnScreen.y - pointerOnScreen.y;
  const remainingFraction = 2 ** (-elapsedInMilliseconds / followHalfLifeInMilliseconds);
  if (Math.hypot(deltaX, deltaY) * remainingFraction <= snapDistanceInPixels) return pointerOnScreen;

  return {
    x: pointerOnScreen.x + deltaX * remainingFraction,
    y: pointerOnScreen.y + deltaY * remainingFraction,
  };
}
