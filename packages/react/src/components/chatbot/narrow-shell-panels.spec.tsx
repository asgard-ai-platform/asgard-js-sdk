// @vitest-environment jsdom
import { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConversationMessage, MessageTemplateType } from '@asgard-js/core';

/**
 * TASK-008 — the built-in panels cover a shell narrower than 640px, and a card that *arrives* is no longer
 * the same event as a card the user *clicks*.
 *
 * The whole `<Chatbot>` is mounted because the wiring between card, shell width and panel is the thing under
 * test. Only the two panels are stubbed. jsdom has no layout, so the width is supplied here, and what the
 * classes look like (full size, Tab order) is checked in a browser instead.
 */

interface StubPanelProps {
  onClose: () => void;
  controller: {
    requestedFile?: { kind: string; sandboxName: string; absolutePath: string } | null;
    requestedBrowser?: { sandboxName: string } | null;
  };
}

vi.mock('../file-explorer/file-explorer-panel', () => ({
  FileExplorerPanel: ({ onClose, controller }: StubPanelProps): ReactNode => (
    <div data-testid="explorer">
      <span>{controller.requestedFile && Object.values(controller.requestedFile).slice(0, 4).join(' ')}</span>
      <button onClick={onClose}>close explorer</button>
    </div>
  ),
}));

vi.mock('../sandbox-browser/sandbox-browser-panel', () => ({
  SandboxBrowserPanel: ({ onClose, controller }: StubPanelProps): ReactNode => (
    <div data-testid="browser">
      <span>{controller.requestedBrowser?.sandboxName}</span>
      <button onClick={onClose}>close browser</button>
    </div>
  ),
}));

const { Chatbot } = await import('./chatbot');

const CARDS = {
  file: { title: 'File card', uri: 'sandbox://sb-1/open-file?absolute_path=%2Fwork%2Fa.md' },
  folder: { title: 'Folder card', uri: 'sandbox://sb-1/open-folder?absolute_path=%2Fwork%2Fout' },
  browser: { title: 'Browser card', uri: 'sandbox://sb-1/open-browser' },
};

type CardKind = keyof typeof CARDS;

function card(kind: CardKind): ConversationMessage {
  const { title, uri } = CARDS[kind];

  return {
    type: 'bot',
    eventType: 'asgard.message.complete',
    isTyping: false,
    typingText: '',
    messageId: `card-${kind}`,
    time: new Date(0),
    message: {
      messageId: `card-${kind}`,
      replyToCustomMessageId: '',
      text: '',
      payload: null,
      isDebug: false,
      idx: 0,
      template: {
        type: MessageTemplateType.ATTACHMENT,
        attachments: [{ title, text: '', defaultAction: { type: 'uri', uri } }],
        quickReplies: [],
      },
    },
  } as unknown as ConversationMessage;
}

let shellWidth = 0;
const observers = new Set<() => void>();

/** Change the width the shell measures, and tell everything that observes it. */
function resizeShell(width: number): void {
  shellWidth = width;
  act(() => observers.forEach(notify => notify()));
}

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      private readonly notify: () => void;

      constructor(callback: (entries: unknown[]) => void) {
        this.notify = (): void => callback([]);
      }

      observe(): void {
        observers.add(this.notify);
      }

      unobserve(): void {
        observers.delete(this.notify);
      }

      disconnect(): void {
        observers.delete(this.notify);
      }
    },
  );
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(() => shellWidth);
  // The channel does not exist yet. With `autoResetChannel={false}` it is then created from `initMessages`,
  // without a run; an existing channel would be restored instead, and `initMessages` ignored.
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('', { status: 404 })),
  );
});

afterEach(() => {
  cleanup();
  observers.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type ShellProps = Partial<Parameters<typeof Chatbot>[0]>;

async function mountShell(width: number, kinds: CardKind[], props: ShellProps = {}): Promise<ShellProps> {
  shellWidth = width;
  const callbacks = { onSandboxOpenFile: vi.fn(), onSandboxOpenFolder: vi.fn(), onSandboxOpenBrowser: vi.fn() };

  render(
    <Chatbot
      title="demo"
      config={{ botProviderEndpoint: 'https://example.com/ns/n/bot-provider/b' }}
      customChannelId="ch-1"
      autoResetChannel={false}
      initMessages={kinds.map(card)}
      sandboxBrowser="builtin"
      {...callbacks}
      {...props}
    />,
  );

  for (const kind of kinds) await screen.findByText(CARDS[kind].title);

  return callbacks;
}

const click = (text: string): boolean => fireEvent.click(screen.getByText(text));
const explorer = (): HTMLElement | null => screen.queryByTestId('explorer');
const browser = (): HTMLElement | null => screen.queryByTestId('browser');
const chatColumn = (): Element => document.querySelector('[class*="chatbot__chat_column"]') as Element;
const asideOf = (panel: HTMLElement | null): Element => panel?.closest('aside') as Element;

const COVER = /chatbot__aside--cover/;
const COVERED = /chatbot--covered/;

describe('a card that arrives', () => {
  it.each(['file', 'folder', 'browser'] as const)(
    'does not open a panel on a narrow shell, but still tells the host (%s)',
    async kind => {
      const callbacks = await mountShell(375, [kind], {
        autoRevealOnOpenFileCard: true,
        autoRevealOnOpenBrowserCard: true,
      });
      const callback = {
        file: callbacks.onSandboxOpenFile,
        folder: callbacks.onSandboxOpenFolder,
        browser: callbacks.onSandboxOpenBrowser,
      }[kind];

      await waitFor(() => expect(callback).toHaveBeenCalledTimes(1));
      expect(explorer()).toBeNull();
      expect(browser()).toBeNull();
    },
  );

  it('keeps the target, so opening the explorer by hand lands on it', async () => {
    await mountShell(375, ['file']);

    fireEvent.click(screen.getByLabelText('File Explorer'));

    expect(explorer()?.textContent).toContain('file sb-1 sb-1 /work/a.md');
  });

  it('opens the explorer on a wide shell, as before', async () => {
    await mountShell(640, ['file']);

    await waitFor(() => expect(explorer()).not.toBeNull());
  });

  it('follows the host settings on a wide shell, as before', async () => {
    const callbacks = await mountShell(640, ['file', 'browser'], { autoRevealOnOpenFileCard: false });

    await waitFor(() => expect(callbacks.onSandboxOpenBrowser).toHaveBeenCalledTimes(1));
    expect(explorer()).toBeNull();
    expect(browser()).toBeNull();
  });

  it('opens the browser on a wide shell only when the host asks for it, as before', async () => {
    await mountShell(640, ['browser'], { autoRevealOnOpenBrowserCard: true });

    await waitFor(() => expect(browser()).not.toBeNull());
  });
});

describe('a card that the user clicks', () => {
  const CASES = ([375, 800] as const).flatMap(width =>
    (['file', 'folder', 'browser'] as const).map(kind => ({ width, kind })),
  );

  it.each(CASES)('opens its panel at $width px with auto-reveal off ($kind)', async ({ width, kind }) => {
    await mountShell(width, [kind], { autoRevealOnOpenFileCard: false, autoRevealOnOpenBrowserCard: false });

    click(CARDS[kind].title);

    if (kind === 'browser') {
      expect(browser()?.textContent).toContain('sb-1');
    } else {
      expect(explorer()?.textContent).toContain(
        kind === 'file' ? 'file sb-1 sb-1 /work/a.md' : 'folder sb-1 sb-1 /work/out',
      );
    }
  });
});

describe('a panel on a narrow shell', () => {
  it('covers the chat column, and gives it back when closed', async () => {
    await mountShell(375, ['file']);
    click(CARDS.file.title);

    expect(asideOf(explorer()).className).toMatch(COVER);
    expect(chatColumn().className).toMatch(COVERED);

    click('close explorer');

    expect(explorer()).toBeNull();
    expect(chatColumn().className).not.toMatch(COVERED);
  });

  it('switches at 640px without remounting the panel', async () => {
    await mountShell(640, ['file'], { autoRevealOnOpenFileCard: false });
    click(CARDS.file.title);
    const panel = explorer();
    expect(asideOf(panel).className).not.toMatch(COVER);
    expect(chatColumn().className).not.toMatch(COVERED);

    resizeShell(639);
    expect(explorer()).toBe(panel);
    expect(asideOf(panel).className).toMatch(COVER);
    expect(chatColumn().className).toMatch(COVERED);

    resizeShell(640);
    expect(explorer()).toBe(panel);
    expect(asideOf(panel).className).not.toMatch(COVER);
  });

  it('keeps its layout while the host hides the shell', async () => {
    await mountShell(375, ['file']);
    click(CARDS.file.title);

    resizeShell(0);

    expect(asideOf(explorer()).className).toMatch(COVER);
  });

  it('shows the browser first when both are open, then the explorer, then the chat', async () => {
    await mountShell(800, ['file', 'browser'], { autoRevealOnOpenFileCard: false });
    click(CARDS.file.title);
    click(CARDS.browser.title);
    expect(asideOf(explorer()).className).not.toMatch(COVERED);

    resizeShell(375);
    expect(asideOf(browser()).className).not.toMatch(COVERED);
    expect(asideOf(explorer()).className).toMatch(COVERED);
    expect(chatColumn().className).toMatch(COVERED);

    click('close browser');
    expect(asideOf(explorer()).className).not.toMatch(COVERED);
    expect(chatColumn().className).toMatch(COVERED);

    click('close explorer');
    expect(chatColumn().className).not.toMatch(COVERED);
  });
});
