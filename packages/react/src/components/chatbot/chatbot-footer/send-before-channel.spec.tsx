// @vitest-environment jsdom
import { ReactNode, useContext, useRef } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Channel } from '@asgard-js/core';
import { AsgardServiceContext, AsgardServiceContextValue } from '../../../context/asgard-service-context';
import { AsgardTemplateContextProvider } from '../../../context/asgard-template-context';
import { FileDropContextProvider } from '../../../context/file-drop-context';
// The `?react` suffix is a vite-plugin-svgr transform; under vitest it resolves to the asset URL string.
vi.mock('../../../icons/paperclip.svg?react', () => ({ default: (): null => null }));
vi.mock('../../../icons/send.svg?react', () => ({ default: (): null => null }));
vi.mock('../../../icons/stop.svg?react', () => ({ default: (): null => null }));

const { ChatComposer } = await import('./chat-composer');

/**
 * asgard-js-sdk#535 — the channel does not exist until `GET /channel/metadata` has answered, and
 * `isConnecting` is still false during that wait. A send then reached no channel, but the composer had
 * already cleared the draft, so the message was lost without a trace.
 */

function Harness({ override }: { override: Partial<AsgardServiceContextValue> }): ReactNode {
  const base = useContext(AsgardServiceContext);
  const footerRef = useRef<HTMLDivElement | null>(null);

  return (
    <AsgardServiceContext.Provider value={{ ...base, ...override }}>
      <AsgardTemplateContextProvider locale="en-US">
        <FileDropContextProvider>
          <div ref={footerRef}>
            <ChatComposer enableUpload enableDocumentUpload footerRef={footerRef} />
          </div>
        </FileDropContextProvider>
      </AsgardTemplateContextProvider>
    </AsgardServiceContext.Provider>
  );
}

const channelA = { id: 'a' } as unknown as Channel;
const channelB = { id: 'b' } as unknown as Channel;

const textbox = (): HTMLTextAreaElement => screen.getByRole('textbox') as HTMLTextAreaElement;
const sendButton = (): HTMLButtonElement => screen.getByLabelText('Send') as HTMLButtonElement;

function type(text: string): void {
  fireEvent.change(textbox(), { target: { value: text } });
}

async function attachOne(): Promise<void> {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const file = new File(['margins'], 'margins.txt', { type: 'text/plain' });
  fireEvent.change(input, { target: { files: [file] } });
  await screen.findByText('margins.txt');
}

const client = {
  uploadFile: vi.fn().mockResolvedValue({ data: [{ blobId: 'blob-1' }] }),
} as unknown as AsgardServiceContextValue['client'];

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {
        return undefined;
      }
      unobserve(): void {
        return undefined;
      }
      disconnect(): void {
        return undefined;
      }
    },
  );
});

afterEach(cleanup);
afterAll(() => {
  vi.unstubAllGlobals();
});

describe('composer before the channel exists (#535)', () => {
  it('R1, R2: the user can type, but Enter does not send and keeps the draft', () => {
    const sendMessage = vi.fn();
    render(<Harness override={{ channel: null, sendMessage }} />);

    expect(textbox().disabled).toBe(false);
    type('hello');
    fireEvent.keyDown(textbox(), { key: 'Enter' });

    expect(sendMessage).not.toHaveBeenCalled();
    expect(textbox().value).toBe('hello');
    expect(sendButton().disabled).toBe(true);
  });

  it.each([
    ['Enter', (): boolean => fireEvent.keyDown(textbox(), { key: 'Enter' })],
    ['the send button', (): boolean => fireEvent.click(sendButton())],
  ])('R3: once the channel exists, %s sends the draft typed during the wait', (_name, submit) => {
    const sendMessage = vi.fn();
    const { rerender } = render(<Harness override={{ channel: null, sendMessage }} />);

    type('hello');
    rerender(<Harness override={{ channel: channelA, sendMessage }} />);
    submit();

    expect(sendMessage).toHaveBeenCalledTimes(1);
    expect(sendMessage).toHaveBeenCalledWith({ text: 'hello' });
    expect(textbox().value).toBe('');
  });

  it('R4: the first channel keeps an attachment that was added during the wait', async () => {
    const sendMessage = vi.fn();
    const { rerender } = render(<Harness override={{ channel: null, client, customChannelId: 'ch', sendMessage }} />);

    await attachOne();
    rerender(<Harness override={{ channel: channelA, client, customChannelId: 'ch', sendMessage }} />);

    expect(screen.queryByText('margins.txt')).toBeTruthy();
  });

  it('R4: a channel that closes before the next one arrives still drops the attachment', async () => {
    const sendMessage = vi.fn();
    const { rerender } = render(
      <Harness override={{ channel: channelA, client, customChannelId: 'ch', sendMessage }} />,
    );

    await attachOne();
    rerender(<Harness override={{ channel: null, client, customChannelId: 'ch', sendMessage }} />);
    rerender(<Harness override={{ channel: channelB, client, customChannelId: 'ch', sendMessage }} />);

    expect(screen.queryByText('margins.txt')).toBeNull();
  });

  it('R7: preview mode stays disabled', () => {
    render(<Harness override={{ channel: null, sendMessage: undefined }} />);

    expect(textbox().disabled).toBe(true);
    expect(sendButton().disabled).toBe(true);
  });
});
