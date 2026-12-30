// @vitest-environment jsdom
import { createRef, ReactElement, Ref } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Chatbot, ChatbotProps, ChatbotRef } from '../chatbot';
import { ThreadScroller } from './thread-scroller';

/**
 * F-042 / BUG-017 — what the conversation tells the scroller. The whole `<Chatbot>` runs against a scripted backend,
 * because a send and a replayed user message look the same once they are in the thread.
 */

type Frame = Record<string, unknown>;

const frame = (eventType: string, fact: Frame = {}): Frame => ({ eventType, requestId: 'r', fact });
const reply = (messageId: string, template: Frame = { type: 'TEXT', text: messageId }): Frame =>
  frame('asgard.message.complete', { messageComplete: { message: { messageId, text: messageId, template } } });
const userTurn = (messageId: string, text = messageId): Frame =>
  frame('asgard.message.user', { messageUser: { messageId, text, customMessageId: messageId, blobIds: [] } });
const DELTA = frame('asgard.message.delta', { messageDelta: { message: { messageId: 'live', text: 'working' } } });
const DONE = frame('asgard.run.done', { runDone: {} });

/** What the backend says about the channel; `null` = it does not exist yet. */
let runState: string | null;
let stream: ReadableStreamDefaultController<Uint8Array>;
let requests: string[];

function push(...frames: Frame[]): Promise<void> {
  return act(async () => {
    stream.enqueue(new TextEncoder().encode(frames.map(f => `data: ${JSON.stringify(f)}\n\n`).join('')));
    if (frames.includes(DONE)) stream.close();

    // The client gathers frames for 50ms before it hands them over.
    await new Promise(resolve => setTimeout(resolve, 80));
  });
}

const pin = vi.spyOn(ThreadScroller.prototype, 'pin');
const endHistory = vi.spyOn(ThreadScroller.prototype, 'endHistory');
const jumpToLatest = vi.spyOn(ThreadScroller.prototype, 'jumpToLatest');

beforeEach(() => {
  runState = null;
  requests = [];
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

      requests.push(String(input));

      return new Response(new ReadableStream<Uint8Array>({ start: (c): void => void (stream = c) }), {
        headers: { 'content-type': 'text/event-stream' },
      });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  pin.mockClear();
  endHistory.mockClear();
  jumpToLatest.mockClear();
});

function chatbot(props: Partial<ChatbotProps> & { ref: Ref<ChatbotRef> }): ReactElement {
  return (
    <Chatbot
      title="demo"
      config={{ botProviderEndpoint: 'https://example.com/ns/n/bot-provider/b' }}
      customChannelId="ch-1"
      {...props}
    />
  );
}

async function mount(props: Partial<ChatbotProps> = {}): Promise<ChatbotRef> {
  const ref = createRef<ChatbotRef>();

  render(chatbot({ ref, ...props }));
  await waitFor(() => expect(requests).toHaveLength(1));

  return ref.current as ChatbotRef;
}

const send = (chatbot: ChatbotRef, text: string): Promise<void> =>
  act(async () => void chatbot.serviceContext?.sendMessage?.({ text }));

describe('which message is pinned', () => {
  it('is the one the user sent, and the first one is marked as such', async () => {
    const chatbot = await mount();
    await push(reply('welcome'), DONE);

    await send(chatbot, 'first question');
    expect(pin).toHaveBeenCalledTimes(1);
    expect(pin.mock.calls[0][0].first.textContent).toContain('first question');
    expect(pin.mock.calls[0][1]).toBe(true);

    await push(reply('answer'), DONE);
    await send(chatbot, 'second question');
    expect(pin).toHaveBeenCalledTimes(2);
    expect(pin.mock.calls[1][0].last.textContent).toContain('second question');
    expect(pin.mock.calls[1][1]).toBe(false);
  });

  it('is none while the history is replayed', async () => {
    runState = 'IDLE';
    await mount();

    await push(userTurn('q1'), reply('a1'), userTurn('q2'));
    await push(reply('a2'), DONE);

    expect(screen.getByText('q2')).toBeTruthy();
    expect(pin).not.toHaveBeenCalled();
  });

  it('is none for a send that the SDK refuses', async () => {
    const chatbot = await mount();
    await push(reply('welcome'), DONE);
    await send(chatbot, 'first question');
    pin.mockClear();

    // The first run is still going, so this one never reaches the thread.
    await send(chatbot, 'too early');
    await push(reply('answer'), DONE);

    expect(screen.queryByText('too early')).toBeNull();
    expect(pin).not.toHaveBeenCalled();
  });
});

describe('an empty message (BUG-020)', () => {
  it('that the host sends moves nothing, and the first message with content still counts as the first', async () => {
    const chatbot = await mount();
    await push(DONE);

    await send(chatbot, '');
    await push(reply('opening'), DONE);
    expect(pin).not.toHaveBeenCalled();

    await send(chatbot, 'first question');
    expect(pin).toHaveBeenCalledTimes(1);
    expect(pin.mock.calls[0][0].first.textContent).toContain('first question');
    expect(pin.mock.calls[0][1]).toBe(true);
  });

  it('is not drawn and leaves no element, but stays in `messages` and reaches `renderMessageContent`', async () => {
    runState = 'IDLE';
    const seen = new Set<string>();
    const ref = createRef<ChatbotRef>();
    const renderMessageContent: ChatbotProps['renderMessageContent'] = ({ message, renderDefaultContent }) => {
      seen.add(message.messageId);

      return renderDefaultContent();
    };

    render(chatbot({ ref, renderMessageContent }));
    await waitFor(() => expect(requests).toHaveLength(1));

    await push(userTurn('empty', ''), reply('opening'), userTurn('q1'), reply('answer'), DONE);

    expect(document.querySelectorAll('.asgard-text-template--user')).toHaveLength(1);
    expect(screen.getByText('q1').closest('.asgard-chatbot-body > *')?.childElementCount).toBe(3);
    expect(ref.current?.serviceContext?.messages?.has('empty')).toBe(true);
    expect(seen).toContain('empty');
  });
});

describe('what a host does', () => {
  it('a message sent from `onMessageSent` is pinned like any other', async () => {
    const onMessageSent = vi.fn();
    const ref = await mount({ onMessageSent });
    await push(reply('welcome'), DONE);
    onMessageSent.mockImplementationOnce(() => void ref.serviceContext?.sendMessage?.({ text: 'queued question' }));

    await send(ref, 'first question');
    await push(reply('answer'), DONE);

    expect(pin).toHaveBeenCalledTimes(2);
    expect(pin.mock.calls[1][0].last.textContent).toContain('queued question');
  });

  it('`scrollToBottom` is the same as "jump to latest", with the behavior it was given', async () => {
    const ref = await mount();
    await push(reply('welcome'), DONE);
    await send(ref, 'first question');

    act(() => ref.serviceContext?.scrollToBottom?.('instant'));
    expect(jumpToLatest).toHaveBeenLastCalledWith('instant');

    act(() => ref.serviceContext?.scrollToBottom?.());
    expect(jumpToLatest).toHaveBeenLastCalledWith('smooth');
  });

  it('switching `authState` away and back enters the conversation again: following', async () => {
    const ref = createRef<ChatbotRef>();
    const { rerender } = render(chatbot({ ref }));
    await waitFor(() => expect(requests).toHaveLength(1));
    await push(reply('welcome', { type: 'TEXT', text: 'welcome' }), DONE);
    act(() => ref.current?.serviceContext?.setFollowingLatest?.(false));
    expect(ref.current?.serviceContext?.isFollowingLatest).toBe(false);

    rerender(chatbot({ ref, authState: 'loading' }));
    rerender(chatbot({ ref, authState: 'authenticated' }));

    expect(ref.current?.serviceContext?.isFollowingLatest).toBe(true);
  });
});

describe('when the history ends', () => {
  it('is not during a replay', async () => {
    runState = 'IDLE';
    await mount();

    await push(userTurn('q1'), reply('a1'), DONE);

    expect(endHistory).not.toHaveBeenCalled();
  });

  it('is with the first unfinished message after a reload during a run', async () => {
    runState = 'RUNNING';
    await mount();

    await push(userTurn('q1'), reply('a1'));
    expect(endHistory).not.toHaveBeenCalled();

    await push(DELTA);
    expect(endHistory).toHaveBeenCalled();
  });
});

describe('things that used to scroll the thread or the page', () => {
  it('no longer do: a video card, an audio card and focusing the input', async () => {
    const scrollIntoView = vi.fn();
    const scrollTo = vi.fn();
    vi.stubGlobal('scrollTo', scrollTo);
    HTMLElement.prototype.scrollIntoView = scrollIntoView;
    HTMLElement.prototype.scrollTo = scrollTo;
    await mount();

    await push(
      reply('video', { type: 'VIDEO', previewImageUrl: 'p.png', originalContentUrl: 'v.mp4', duration: 1000 }),
      reply('audio', { type: 'AUDIO', originalContentUrl: 'a.mp3', duration: 1000 }),
      DONE,
    );
    fireEvent.load(screen.getByAltText('Video preview'));
    fireEvent.focus(screen.getByRole('textbox'));
    await act(() => new Promise(resolve => setTimeout(resolve, 400)));

    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
