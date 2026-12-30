// @vitest-environment jsdom
import { ReactNode, useRef } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HttpError } from '@asgard-js/core';
import { AsgardServiceContextProvider } from '../../../context/asgard-service-context';
import { AsgardTemplateContextProvider } from '../../../context/asgard-template-context';
import { FileDropContextProvider } from '../../../context/file-drop-context';

// The `?react` suffix is a vite-plugin-svgr transform; under vitest it resolves to the asset URL string.
vi.mock('../../../icons/paperclip.svg?react', () => ({ default: (): null => null }));
vi.mock('../../../icons/send.svg?react', () => ({ default: (): null => null }));
vi.mock('../../../icons/stop.svg?react', () => ({ default: (): null => null }));
const { ChatComposer } = await import('./chat-composer');

/**
 * sdk-pm#164 — an upload failure used to stop at the composer: the chip turned red and the consumer was
 * told nothing, so it could not tell "no seat" (403 + 4024) from "no permission" (403 + 1001).
 *
 * These go through the real provider and the real client, with only `fetch` stubbed, because the defect was
 * in the wiring between them.
 */

const CONFIG = { botProviderEndpoint: 'https://api.example.com/ns/x/bot-provider/y' };

function Composer(): ReactNode {
  const footerRef = useRef<HTMLDivElement | null>(null);

  return (
    <div ref={footerRef}>
      <ChatComposer enableUpload enableDocumentUpload footerRef={footerRef} />
    </div>
  );
}

async function mount(onSseError?: (error: unknown) => void): Promise<void> {
  const onChannelReady = vi.fn();

  render(
    <AsgardServiceContextProvider
      config={CONFIG}
      customChannelId="ch"
      autoResetChannel={false}
      onSseError={onSseError}
      onChannelReady={onChannelReady}
    >
      <AsgardTemplateContextProvider locale="en-US">
        <FileDropContextProvider>
          <Composer />
        </FileDropContextProvider>
      </AsgardTemplateContextProvider>
    </AsgardServiceContextProvider>,
  );

  // The composer drops pending attachments when the channel instance changes, so pick only once it exists.
  await waitFor(() => expect(onChannelReady).toHaveBeenCalled());
}

function stubUpload(upload: () => Promise<Response>): void {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      String(input).endsWith('/blob') ? upload() : Promise.resolve(new Response('', { status: 404 })),
    ),
  );
}

const refuse = (reasonCode: number) => (): Promise<Response> =>
  Promise.resolve(
    new Response(JSON.stringify({ reason_code: reasonCode, success: false }), {
      status: 403,
      statusText: 'Forbidden',
    }),
  );

async function pick(...files: File[]): Promise<void> {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;

  await act(async () => {
    fireEvent.change(input, { target: { files } });
  });
}

const textFile = (name: string): File => new File(['x'], name, { type: 'text/plain' });

const failedChips = (): number => document.querySelectorAll('[class*="chip__error"]').length;

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = (): void => undefined;
      unobserve = (): void => undefined;
      disconnect = (): void => undefined;
    },
  );
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('sdk-pm#164 — a failed attachment upload reaches onSseError', () => {
  it.each([4024, 1001])('R2: hands over the HttpError with reason_code %i', async reasonCode => {
    const onSseError = vi.fn();
    stubUpload(refuse(reasonCode));
    await mount(onSseError);

    await pick(textFile('a.txt'));

    await waitFor(() => expect(onSseError).toHaveBeenCalledTimes(1));
    const error = onSseError.mock.calls[0][0] as HttpError;
    expect(error).toBeInstanceOf(HttpError);
    expect(error.status).toBe(403);
    expect(JSON.parse(String(error.body)).reason_code).toBe(reasonCode);
  });

  it('R2: reports each failed file of one pick', async () => {
    const onSseError = vi.fn();
    stubUpload(refuse(4024));
    await mount(onSseError);

    await pick(textFile('a.txt'), textFile('b.txt'));

    await waitFor(() => expect(onSseError).toHaveBeenCalledTimes(2));
  });

  it('R2: reports a network failure as the original error', async () => {
    const onSseError = vi.fn();
    const failure = new TypeError('Failed to fetch');
    stubUpload(() => Promise.reject(failure));
    await mount(onSseError);

    await pick(textFile('a.txt'));

    await waitFor(() => expect(onSseError).toHaveBeenCalledWith(failure));
  });

  it('R3: marks the attachment as failed and shows no reason', async () => {
    stubUpload(refuse(4024));
    await mount(vi.fn());

    await pick(textFile('a.txt'));

    await waitFor(() => expect(failedChips()).toBe(1));
    expect(screen.getByText('a.txt')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/4024|403|Forbidden|上傳失敗/);
  });

  it('R4: a throwing onSseError neither blocks the error state nor escapes', async () => {
    const onSseError = vi.fn(() => {
      throw new Error('consumer bug');
    });
    stubUpload(refuse(4024));
    await mount(onSseError);

    // An escaping error would be an unhandled rejection, which fails the vitest run on its own.
    await pick(textFile('a.txt'));

    await waitFor(() => expect(onSseError).toHaveBeenCalledTimes(1));
    expect(failedChips()).toBe(1);
  });

  it('R4: works without an onSseError', async () => {
    stubUpload(refuse(4024));
    await mount();

    await pick(textFile('a.txt'));

    await waitFor(() => expect(failedChips()).toBe(1));
  });

  it('R5: stays silent on success and on a file that fails validation', async () => {
    const onSseError = vi.fn();
    const alert = vi.fn();
    const upload = vi.fn(() => Promise.resolve(new Response(JSON.stringify({ data: [{ blobId: 'b1' }] }))));
    vi.stubGlobal('alert', alert);
    stubUpload(upload);
    await mount(onSseError);

    await pick(textFile('ok.txt'));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(1));
    await pick(new File(['x'], 'bad.exe', { type: 'application/x-msdownload' }));

    expect(alert).toHaveBeenCalledTimes(1);
    expect(failedChips()).toBe(0);
    expect(onSseError).not.toHaveBeenCalled();
  });
});
