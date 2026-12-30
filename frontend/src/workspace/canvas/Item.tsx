import { useRef } from 'react';
import type { ComponentPropsWithoutRef, MouseEvent } from 'react';
import './item.css';

type ItemProps = Omit<ComponentPropsWithoutRef<'button'>, 'type' | 'style' | 'onAuxClick' | 'onKeyDown'> & {
  positionInWorkspace: { x: number; y: number };
  onRemove: () => void;
};

const secondaryClickIntervalInMilliseconds = 400;
const secondaryClickDistanceInPixels = 10;

export function Item({ positionInWorkspace, onRemove, className, children, ...buttonProps }: ItemProps) {
  const previousSecondaryClick = useRef<{ x: number; y: number; time: number } | null>(null);

  function removeOnRepeatedSecondaryClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.button !== 2) return;
    const { clientX: x, clientY: y, timeStamp: time } = event;
    const previous = previousSecondaryClick.current;
    if (previous && time - previous.time <= secondaryClickIntervalInMilliseconds &&
        Math.hypot(x - previous.x, y - previous.y) <= secondaryClickDistanceInPixels) {
      previousSecondaryClick.current = null;
      onRemove();
    } else {
      previousSecondaryClick.current = { x, y, time };
    }
  }

  return (
    <button
      {...buttonProps}
      type="button"
      className={className ? `canvas-item ${className}` : 'canvas-item'}
      style={{ left: positionInWorkspace.x, top: positionInWorkspace.y }}
      aria-keyshortcuts="Delete"
      onAuxClick={removeOnRepeatedSecondaryClick}
      onKeyDown={(event) => {
        if (event.key !== 'Delete') return;
        event.preventDefault();
        onRemove();
      }}
    >
      {children}
    </button>
  );
}
