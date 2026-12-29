// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AsgardServiceClient, ChannelMetadata, ClientConfig, FetchSsePayload } from '@asgard-js/core';
import type { AsgardServiceContextValue } from './asgard-service-context';

/**
 * asgard-js-sdk#535 — `sendMessage` on a channel that does not exist yet used to be `channel?.sendMessage()`:
 * nothing was sent, the promise resolved, and `onMessageSent` told the host that it was.
 */

const scripted = vi.hoisted(() => ({ client: null as unknown }));

vi.mock('../hooks', async importOriginal => ({
  ...(await importOriginal<typeof import('../hooks')>()),
  useAsgardServiceClient: (): unknown => scripted.client,
}));

const { AsgardServiceContextProvider, useAsgardContext } = await import('./asgard-service-context');

const CONFIG: ClientConfig = { botProviderEndpoint: 'https://example.test/ns/ns-1/bot-provider/bp-1' };

let latest: AsgardServiceContextValue | null = null;

function Probe(): null {
  latest = useAsgardContext();

  return null;
}

function scriptClient(channelMetadata: () => Promise<ChannelMetadata | null>): FetchSsePayload[] {
  const sent: FetchSsePayload[] = [];

  scripted.client = {
    channelMetadata,
    fetchSse(payload: FetchSsePayload): void {
      sent.push(payload);
    },
  } as unknown as AsgardServiceClient;

  return sent;
}

async function mount(onSseError: (error: unknown) => void, onMessageSent: () => void): Promise<void> {
  render(
    <AsgardServiceContextProvider
      config={CONFIG}
      customChannelId="ch"
      autoResetChannel={false}
      onSseError={onSseError}
      onMessageSent={onMessageSent}
    >
      <Probe />
    </AsgardServiceContextProvider>,
  );
  await act(async () => undefined);
}

afterEach(() => {
  latest = null;
  cleanup();
});

describe('sendMessage before the channel exists (#535)', () => {
  it('R5: refuses, reports it once, and does not claim that the message was sent', async () => {
    const sent = scriptClient(() => new Promise(() => undefined));
    const onSseError = vi.fn();
    const onMessageSent = vi.fn();
    await mount(onSseError, onMessageSent);

    await expect(latest?.sendMessage?.({ text: 'hello' })).resolves.toBeUndefined();

    expect(sent).toEqual([]);
    expect(onMessageSent).not.toHaveBeenCalled();
    expect(onSseError).toHaveBeenCalledTimes(1);
    expect(onSseError.mock.calls[0][0]).toMatchObject({ name: 'ChannelNotReadyError' });
  });

  it('R6: a failed metadata request still leaves a channel that accepts messages', async () => {
    const sent = scriptClient(() => Promise.reject(new Error('503')));
    const onSseError = vi.fn();
    await mount(onSseError, vi.fn());

    expect(latest?.channel).not.toBeNull();
    onSseError.mockClear();
    await act(async () => {
      void latest?.sendMessage?.({ text: 'hello' });
    });

    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ text: 'hello' });
    expect(onSseError).not.toHaveBeenCalled();
  });
});
