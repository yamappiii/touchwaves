import { useRef, useEffect, useCallback } from 'react';

/**
 * requestAnimationFrame-based animation loop hook.
 * Tracks delta time between frames and caps it when returning
 * from a background tab to prevent massive jumps.
 */
export function useAnimationLoop(
  callback: (time: number, deltaTime: number) => void,
  active: boolean = true
) {
  const rafId = useRef<number>(0);
  const previousTime = useRef<number>(0);
  const callbackRef = useRef(callback);

  // Always keep the latest callback without re-triggering the effect
  callbackRef.current = callback;

  const loop = useCallback((timestamp: number) => {
    const prev = previousTime.current;
    // On the very first frame, treat deltaTime as ~16ms (60fps)
    let deltaTime = prev === 0 ? 16.667 : timestamp - prev;

    // Cap deltaTime to 100ms to handle tab-background scenarios.
    // Without this cap, animations would jump wildly after the user
    // switches back from another tab.
    if (deltaTime > 100) {
      deltaTime = 16.667;
    }

    previousTime.current = timestamp;

    callbackRef.current(timestamp, deltaTime);

    rafId.current = requestAnimationFrame(loop);
  }, []);

  useEffect(() => {
    if (!active) {
      return;
    }

    previousTime.current = 0;
    rafId.current = requestAnimationFrame(loop);

    // Pause the loop when the tab becomes hidden to save resources
    const handleVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafId.current);
        rafId.current = 0;
      } else {
        // Reset previous time so the first frame back doesn't spike
        previousTime.current = 0;
        rafId.current = requestAnimationFrame(loop);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelAnimationFrame(rafId.current);
      rafId.current = 0;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [active, loop]);
}
