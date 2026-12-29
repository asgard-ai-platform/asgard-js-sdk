import { useCallback, useRef, useState } from 'react';

/** Below this shell width a built-in panel covers the chat instead of sitting beside it (TASK-008). */
const NARROW_SHELL_WIDTH = 640;

interface NarrowShell {
  /** Attach to the shell element. */
  shellRef: (element: HTMLDivElement | null) => void;
  /** Drives the layout. */
  narrow: boolean;
  /**
   * Measures now. For decisions made outside render: a card can arrive before the width of a shell that has
   * just mounted has reached `narrow`.
   */
  isNarrow: () => boolean;
}

/**
 * Tracks whether the shell itself is narrow — not the viewport, since hosts mount it in side panels.
 *
 * Measured in JS because a CSS container query needs `container-type: inline-size`, which stops the shell
 * from being sized by its content and collapses it to 0 in a flex row.
 */
export function useNarrowShell(): NarrowShell {
  const [narrow, setNarrow] = useState(false);
  const elementRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const lastRef = useRef(false);

  const isNarrow = useCallback((): boolean => {
    const width = elementRef.current?.offsetWidth ?? 0;

    // 0 means that the host hides the shell (`display: none`), not that it is narrow: keep the last answer.
    if (width > 0) lastRef.current = width < NARROW_SHELL_WIDTH;

    return lastRef.current;
  }, []);

  const shellRef = useCallback(
    (element: HTMLDivElement | null): void => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      elementRef.current = element;

      if (!element) return;

      const update = (): void => setNarrow(isNarrow());

      update();
      observerRef.current = new ResizeObserver(update);
      observerRef.current.observe(element);
    },
    [isNarrow],
  );

  return { shellRef, narrow, isNarrow };
}
