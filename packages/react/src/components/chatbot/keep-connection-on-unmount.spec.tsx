// @vitest-environment jsdom
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Chatbot } from './chatbot';

// TASK-007 — the whole unmount path, with only `fetch` replaced. The client and the channel each clean up on
// unmount; testing them apart missed that the channel cut the connection the client had just decided to keep.

interface Send {
  signal: AbortSignal;
  respond: () => void;
}

let sends: Send[];

beforeEach(() => {
  sends = [];
  // jsdom has no layout; the chatbot only needs the class to exist.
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
    vi.fn((input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      if (!String(input).includes('/message/sse')) return Promise.resolve(new Response(null, { status: 404 }));

      return new Promise((resolve, reject) => {
        const signal = init?.signal as AbortSignal;
        signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        sends.push({ signal, respond: () => resolve(new Response(new ReadableStream(), { status: 200 })) });
      });
    }),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Mount a chatbot on a new channel: the opening turn is the send that is still on its way. */
async function mountAndLeave(keepConnectionOnUnmount: boolean): Promise<Send> {
  const { unmount } = render(
    <Chatbot
      title="t"
      config={{ botProviderEndpoint: 'https://example.invalid/ns/n/bot-provider/b' }}
      customChannelId="ch-1"
      keepConnectionOnUnmount={keepConnectionOnUnmount}
    />,
  );

  await waitFor(() => expect(sends).toHaveLength(1));
  unmount();

  return sends[0];
}

describe('Chatbot keepConnectionOnUnmount (TASK-007)', () => {
  it('keeps the send open after unmount until the backend answers it', async () => {
    const send = await mountAndLeave(true);
    expect(send.signal.aborted).toBe(false);

    send.respond();
    await waitFor(() => expect(send.signal.aborted).toBe(true));
  });

  it('closes the connection on unmount by default', async () => {
    const send = await mountAndLeave(false);
    expect(send.signal.aborted).toBe(true);
  });
});
