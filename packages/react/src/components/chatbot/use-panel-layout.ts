import { useState } from 'react';
import { panelsCoverChat, ShellWidth } from './use-shell-width';

interface PanelLayout {
  /** An open panel covers the shell, and the chat is hidden behind it. */
  covered: boolean;
  /** The File Explorer is open but hidden behind the browser panel. */
  explorerHidden: boolean;
  /** The browser panel is open but hidden behind the File Explorer. */
  browserHidden: boolean;
}

/**
 * Decides which built-in panel the user sees when the shell has no room for every open one (TASK-010). The
 * browser comes first, except when the user opens the File Explorer while the browser is already open.
 *
 * That exception needs no help from the card or the header button: in a `medium` shell an arriving card never
 * opens a second panel, so an explorer that opens next to an open browser was always opened by the user.
 */
export function usePanelLayout(shellWidth: ShellWidth, explorerOpen: boolean, browserOpen: boolean): PanelLayout {
  const [last, setLast] = useState({ shellWidth, explorerOpen, browserOpen, explorerOnTop: false });
  let { explorerOnTop } = last;

  // Adjusted during render, not in an effect, so the browser never flashes over the explorer for a frame.
  if (last.shellWidth !== shellWidth || last.explorerOpen !== explorerOpen || last.browserOpen !== browserOpen) {
    const justOpenedByUser = last.shellWidth === 'medium' && last.browserOpen && !last.explorerOpen;

    explorerOnTop = shellWidth === 'medium' && explorerOpen && browserOpen && (last.explorerOnTop || justOpenedByUser);
    setLast({ shellWidth, explorerOpen, browserOpen, explorerOnTop });
  }

  const bothOpen = explorerOpen && browserOpen;
  const covered = (explorerOpen || browserOpen) && panelsCoverChat(shellWidth, bothOpen);

  return {
    covered,
    explorerHidden: covered && bothOpen && !explorerOnTop,
    browserHidden: covered && bothOpen && explorerOnTop,
  };
}
