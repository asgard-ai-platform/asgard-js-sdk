import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchEventSource } from '@microsoft/fetch-event-source';
import { FetchSseAction } from '../constants/enum';
import type { FetchSseOptions } from '../types';
import AsgardServiceClient from './client';
import Channel from './channel';
import Conversation from './conversation';

// TASK-007 — `detach` backs `keepConnectionOnUnmount`: the page is gone, but the message the user just sent
// must survive. Measured on the dev backends: a POST dropped before its response loses the message, while one
// dropped at the response still runs to completion. So the response is the moment to let go — not the end of
// the reply, which can be more than a minute later.
//
// Only the transport library is mocked, so the client and `createSseObservable` are tested together and
// "closed" means the abort signal that the real request listens to.

vi.mock('@microsoft/fetch-event-source', () => ({ fetchEventSource: vi.fn() }));

const SAFETY_TIMEOUT_MS = 90_000;
const BATCH_WINDOW_MS = 50;

interface Connection {
  signal: AbortSignal;
  onopen: (response: Response) => Promise<void>;
  onmessage: (event: { id?: string; data: string }) => void;
  onclose: () => void;
  onerror: (err: unknown) => number | void;
}

function connection(index = 0): Connection {
  return vi.mocked(fetchEventSource).mock.calls[index][1] as unknown as Connection;
}

const accept = (index = 0): Promise<void> => connection(index).onopen(new Response(null, { status: 200 }));

function makeClient(): AsgardServiceClient {
  return new AsgardServiceClient({ botProviderEndpoint: 'https://api.example.test/ns/x/bot-provider/y' });
}

function send(client: AsgardServiceClient, options?: FetchSseOptions): void {
  client.fetchSse({ customChannelId: 'ch-1', text: 'hi', action: FetchSseAction.NONE }, options);
}

describe('AsgardServiceClient.detach (TASK-007)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.mocked(fetchEventSource).mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps a send open until the backend accepts it, then closes it', async () => {
    const client = makeClient();
    send(client);

    client.detach({ timeoutMs: SAFETY_TIMEOUT_MS });
    expect(connection().signal.aborted).toBe(false);

    await accept();
    expect(connection().signal.aborted).toBe(true);
  });

  it('is not cut short by the channel that closes right after it', async () => {
    const client = makeClient();
    const channel = Channel.create({
      client,
      customChannelId: 'ch-1',
      customMessageId: 'msg-1',
      conversation: new Conversation({ messages: new Map() }),
      statesObserver: vi.fn(),
    });
    void channel.sendMessage({ text: 'hi' });

    // The order of a real unmount: the client is detached first, then the channel is closed.
    client.detach({ timeoutMs: SAFETY_TIMEOUT_MS });
    channel.close();
    expect(connection().signal.aborted).toBe(false);

    await accept();
    expect(connection().signal.aborted).toBe(true);
  });

  it('still lets the consumer cut a send while the page is there', () => {
    const subscription = makeClient().fetchSse({ customChannelId: 'ch-1', text: 'hi', action: FetchSseAction.NONE });

    subscription.unsubscribe();
    expect(connection().signal.aborted).toBe(true);
  });

  it('closes at once when the backend already accepted the send', async () => {
    const client = makeClient();
    send(client);
    await accept();
    expect(connection().signal.aborted).toBe(false);

    client.detach({ timeoutMs: SAFETY_TIMEOUT_MS });
    expect(connection().signal.aborted).toBe(true);
  });

  it('does not keep a transcript rejoin open', () => {
    const client = makeClient();
    client.rejoinSse('ch-1');

    client.detach({ timeoutMs: SAFETY_TIMEOUT_MS });
    expect(connection().signal.aborted).toBe(true);
  });

  it('waits for every send that has no response yet', async () => {
    const client = makeClient();
    send(client);
    send(client);
    client.detach({ timeoutMs: SAFETY_TIMEOUT_MS });

    await accept(0);
    // A reconnect opens the same send again; it must not count for the other one.
    await accept(0);
    expect(connection(1).signal.aborted).toBe(false);

    await accept(1);
    expect(connection(0).signal.aborted).toBe(true);
    expect(connection(1).signal.aborted).toBe(true);
  });

  it('closes when the send fails before it is accepted', () => {
    const client = makeClient();
    send(client);
    client.detach({ timeoutMs: SAFETY_TIMEOUT_MS });

    expect(() => connection().onerror(new Error('connect refused'))).toThrow();
    expect(connection().signal.aborted).toBe(true);
    // Nothing is left waiting, so the safety timer is gone too.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('does not count a send that `transformSsePayload` refused', () => {
    const client = new AsgardServiceClient({
      botProviderEndpoint: 'https://api.example.test/ns/x/bot-provider/y',
      transformSsePayload: (): never => {
        throw new Error('refused');
      },
    });
    expect(() => send(client)).toThrow('refused');

    client.detach({ timeoutMs: SAFETY_TIMEOUT_MS });
    // Nothing to wait for: the client closed at once and set no safety timer.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('closes at the safety timeout when the backend never answers', () => {
    const client = makeClient();
    send(client);
    client.detach({ timeoutMs: SAFETY_TIMEOUT_MS });

    vi.advanceTimersByTime(SAFETY_TIMEOUT_MS - 1);
    expect(connection().signal.aborted).toBe(false);

    vi.advanceTimersByTime(1);
    expect(connection().signal.aborted).toBe(true);
  });

  it('does not call the consumer after the page is gone', async () => {
    const options = { onSseMessage: vi.fn(), onSseError: vi.fn(), onSseCompleted: vi.fn() };
    const client = makeClient();
    send(client, options);
    client.detach({ timeoutMs: SAFETY_TIMEOUT_MS });

    await accept();
    connection().onmessage({ id: '1', data: '{"eventType":"asgard.run.init","fact":{}}' });
    vi.advanceTimersByTime(BATCH_WINDOW_MS);

    expect(options.onSseMessage).not.toHaveBeenCalled();
    expect(options.onSseError).not.toHaveBeenCalled();
    expect(options.onSseCompleted).not.toHaveBeenCalled();
  });

  it('leaves an accepted send alone while the page is still there', async () => {
    const onSseMessage = vi.fn();
    send(makeClient(), { onSseMessage });

    await accept();
    connection().onmessage({ id: '1', data: '{"eventType":"asgard.run.init","fact":{}}' });
    vi.advanceTimersByTime(BATCH_WINDOW_MS);

    expect(connection().signal.aborted).toBe(false);
    expect(onSseMessage).toHaveBeenCalledTimes(1);
  });
});
