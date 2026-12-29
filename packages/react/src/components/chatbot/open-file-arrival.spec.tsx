// @vitest-environment jsdom
import { createRef } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Chatbot, ChatbotRef } from './chatbot';

/**
 * TASK-009 — a host that places its own explorer (`fileExplorer="off"`) hears about a new open-file card.
 * The whole `<Chatbot>` runs against a scripted backend, because what decides "new" is the connection the
 * card came in on, and a stubbed service context would skip exactly that.
 */

type Frame = Record<string, unknown>;

const frame = (eventType: string, fact: Frame = {}): Frame => ({ eventType, requestId: 'r', fact });

function card(messageId: string, title: string, uri: string): Frame {
  return frame('asgard.message.complete', {
    messageComplete: {
      message: {
        messageId,
        replyToCustomMessageId: '',
        text: '',
        payload: null,
        isDebug: false,
        idx: 0,
        template: {
          type: 'ATTACHMENT',
          attachments: [{ title, text: '', defaultAction: { type: 'uri', uri } }],
          quickReplies: [],
        },
      },
    },
  });
}

const fileCard = (id: string): Frame => card(id, id, 'sandbox://sb-1/open-file?absolute_path=%2Fwork%2Fa.md');
const DELTA = frame('asgard.message.delta', { messageDelta: { message: { messageId: 'text', text: 'working' } } });
const DONE = frame('asgard.run.done', { runDone: {} });

/** What the backend answers. `null` metadata = the channel does not exist yet. */
let runState: string | null = null;
let stream: ReadableStreamDefaultController<Uint8Array>;

function push(...frames: Frame[]): Promise<void> {
  const text = frames.map(f => `data: ${JSON.stringify(f)}\n\n`).join('');

  return act(async () => {
    stream.enqueue(new TextEncoder().encode(text));
    if (frames.includes(DONE)) stream.close();

    // The client gathers frames for 50ms before it hands them over.
    await new Promise(resolve => setTimeout(resolve, 80));
  });
}

beforeEach(() => {
  runState = null;
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string | URL) => {
      if (String(input).includes('/channel/metadata')) {
        return runState
          ? Response.json({ data: { title: null, runState, launchedSandboxes: [] } })
          : new Response('', { status: 404 });
      }

      const body = new ReadableStream<Uint8Array>({ start: (c): void => void (stream = c) });

      return new Response(body, { headers: { 'content-type': 'text/event-stream' } });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const sseCalls = (): number =>
  vi.mocked(fetch).mock.calls.filter(([url]) => String(url).includes('/message/sse')).length;

async function mount(props: Partial<Parameters<typeof Chatbot>[0]> = {}): Promise<{
  onArrival: ReturnType<typeof vi.fn>;
  onClick: ReturnType<typeof vi.fn>;
  ref: React.RefObject<ChatbotRef | null>;
}> {
  const onArrival = vi.fn();
  const onClick = vi.fn();
  const ref = createRef<ChatbotRef>();
  const before = sseCalls();

  render(
    <Chatbot
      ref={ref}
      title="demo"
      config={{ botProviderEndpoint: 'https://example.com/ns/n/bot-provider/b' }}
      customChannelId="ch-1"
      fileExplorer="off"
      onSandboxOpenFileArrival={onArrival}
      onSandboxOpenFile={onClick}
      {...props}
    />,
  );
  await waitFor(() => expect(sseCalls()).toBe(before + 1));

  return { onArrival, onClick, ref };
}

describe('a card that arrives while the conversation is open', () => {
  it('tells the host once, and does not look like a click', async () => {
    const { onArrival, onClick } = await mount();

    await push(fileCard('card-1'));
    await push(fileCard('card-1'));

    expect(onArrival.mock.calls).toEqual([['sb-1', '/work/a.md']]);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('tells the host again for a new card on the same file', async () => {
    const { onArrival } = await mount();

    await push(fileCard('card-1'), fileCard('card-2'));

    expect(onArrival).toHaveBeenCalledTimes(2);
  });

  it('reports a click as a click', async () => {
    const { onArrival, onClick } = await mount();
    await push(fileCard('card-1'));

    fireEvent.click(screen.getByText('card-1'));

    expect(onClick.mock.calls).toEqual([['sb-1', '/work/a.md']]);
    expect(onArrival).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['folder', 'sandbox://sb-1/open-folder?absolute_path=%2Fwork'],
    ['browser', 'sandbox://sb-1/open-browser'],
    ['download', 'sandbox://sb-1/download-file?absolute_path=%2Fwork%2Fa.md'],
    ['artifact', 'https://example.com/a.pdf'],
  ])('says nothing for a %s card', async (_, uri) => {
    const { onArrival } = await mount();

    await push(card('card-1', 'other card', uri));

    expect(screen.getByText('other card')).toBeTruthy();
    expect(onArrival).not.toHaveBeenCalled();
  });

  it('uses the callback of the latest render', async () => {
    const latest = vi.fn();
    const props = {
      title: 'demo',
      config: { botProviderEndpoint: 'https://example.com/ns/n/bot-provider/b' },
      customChannelId: 'ch-1',
      fileExplorer: 'off' as const,
    };
    const first = vi.fn();
    const { rerender } = render(<Chatbot {...props} onSandboxOpenFileArrival={first} />);
    await waitFor(() => expect(sseCalls()).toBe(1));
    rerender(<Chatbot {...props} onSandboxOpenFileArrival={latest} />);

    await push(fileCard('card-1'));

    expect(first).not.toHaveBeenCalled();
    expect(latest).toHaveBeenCalledTimes(1);
    expect(sseCalls()).toBe(1);
  });

  it('keeps the run going when the host callback throws', async () => {
    await mount({
      onSandboxOpenFileArrival: (): void => {
        throw new Error('host bug');
      },
    });

    await push(fileCard('card-1'), fileCard('card-2'));

    expect(screen.getByText('card-2')).toBeTruthy();
  });
});

describe('coming back to a conversation', () => {
  it('says nothing for the cards already there, each time, and they still open on click', async () => {
    runState = 'IDLE';

    for (let visit = 1; visit <= 2; visit += 1) {
      const { onArrival, onClick } = await mount();
      await push(fileCard('card-1'), frame('asgard.run.init', { runInit: {} }), DONE);

      fireEvent.click(screen.getByText('card-1'));

      expect(onArrival).not.toHaveBeenCalled();
      expect(onClick).toHaveBeenCalledTimes(1);
      cleanup();
    }
  });

  it('reports only the cards produced afterwards while the agent is still running', async () => {
    runState = 'RUNNING';
    const { onArrival } = await mount();

    await push(fileCard('card-1'), DELTA);
    expect(screen.getByText('card-1')).toBeTruthy();
    expect(onArrival).not.toHaveBeenCalled();

    await push(fileCard('card-2'));
    expect(onArrival).toHaveBeenCalledTimes(1);
  });
});

describe('with the built-in explorer', () => {
  it('keeps calling onSandboxOpenFile on arrival, next to the new callback', async () => {
    const { onArrival, onClick } = await mount({ fileExplorer: 'builtin', autoRevealOnOpenFileCard: false });

    await push(fileCard('card-1'));

    expect(onClick.mock.calls).toEqual([['sb-1', '/work/a.md']]);
    expect(onArrival).toHaveBeenCalledTimes(1);
  });
});
