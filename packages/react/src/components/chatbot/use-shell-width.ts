import { useCallback, useRef, useState } from 'react';

/** Below this shell width a single built-in panel covers the chat instead of sitting beside it (TASK-008). */
const ONE_PANEL_WIDTH = 640;
/** Below this width two panels do not fit: File Explorer 320 + browser 480 + at least 320 of chat (TASK-010). */
const TWO_PANELS_WIDTH = 1120;

/** What fits beside the chat: `narrow` no panel, `medium` one, `wide` both. */
export type ShellWidth = 'narrow' | 'medium' | 'wide';

interface ShellWidthState {
  /** Attach to the shell element. */
  shellRef: (element: HTMLDivElement | null) => void;
  /** Drives the layout. */
  shellWidth: ShellWidth;
  /**
   * Measures now. For decisions made outside render: a card can arrive before the width of a shell that has
   * just mounted has reached `shellWidth`.
   */
  measureShellWidth: () => ShellWidth;
}

/** Whether open panels cover the chat rather than sit beside it. */
export function panelsCoverChat(width: ShellWidth, bothOpen: boolean): boolean {
  return width === 'narrow' || (width === 'medium' && bothOpen);
}

function classify(width: number): ShellWidth {
  if (width < ONE_PANEL_WIDTH) return 'narrow';

  return width < TWO_PANELS_WIDTH ? 'medium' : 'wide';
}

/**
 * Tracks the width of the shell itself — not the viewport, since hosts mount it in side panels.
 *
 * Measured in JS because a CSS container query needs `container-type: inline-size`, which stops the shell
 * from being sized by its content and collapses it to 0 in a flex row.
 */
export function useShellWidth(): ShellWidthState {
  const [shellWidth, setShellWidth] = useState<ShellWidth>('wide');
  const elementRef = useRef<HTMLDivElement | null>(null);
  const observerRef = useRef<ResizeObserver | null>(null);
  const lastRef = useRef<ShellWidth>('wide');

  const measureShellWidth = useCallback((): ShellWidth => {
    const width = elementRef.current?.offsetWidth ?? 0;

    // 0 means that the host hides the shell (`display: none`), not that it is narrow: keep the last answer.
    if (width > 0) lastRef.current = classify(width);

    return lastRef.current;
  }, []);

  const shellRef = useCallback(
    (element: HTMLDivElement | null): void => {
      observerRef.current?.disconnect();
      observerRef.current = null;
      elementRef.current = element;

      if (!element) return;

      const update = (): void => setShellWidth(measureShellWidth());

      update();
      observerRef.current = new ResizeObserver(update);
      observerRef.current.observe(element);
    },
    [measureShellWidth],
  );

  return { shellRef, shellWidth, measureShellWidth };
}
