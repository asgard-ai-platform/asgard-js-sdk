// @vitest-environment jsdom
import { ReactNode, useContext } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  ConversationBotMessage,
  ConversationMessage,
  EventType,
  FeedbackVerdict,
  MessageTemplateType,
  RunKind,
  ToolCallConsentEventData,
} from '@asgard-js/core';
import { AsgardServiceContext, AsgardServiceContextValue } from '../../../context/asgard-service-context';
import { AsgardTemplateContextProvider } from '../../../context/asgard-template-context';
import { ChatbotBody } from './chatbot-body';

/**
 * F-043 — which feedback bars the thread shows. jsdom applies no stylesheet, so these tests read the
 * `data-visibility` the stylesheet keys on; hover, focus and height are checked in a real browser.
 */

function user(messageId: string): ConversationMessage {
  return { type: 'user', messageId, text: messageId, time: new Date(0) };
}

function bot(messageId: string, verdict?: FeedbackVerdict): ConversationBotMessage {
  return {
    type: 'bot',
    messageId,
    eventType: EventType.MESSAGE_COMPLETE,
    isTyping: false,
    typingText: null,
    message: {
      messageId,
      replyToCustomMessageId: '',
      text: messageId,
      payload: null,
      isDebug: false,
      idx: null,
      template: { type: MessageTemplateType.TEXT, text: messageId, quickReplies: [] },
    },
    time: new Date(0),
    raw: '',
    ...(verdict && { feedback: { verdict } }),
  };
}

// The scenario of the ticket: a rated turn, an unrated turn of two replies, and the latest turn of two replies.
const THREE_TURNS = [
  user('u1'),
  bot('a1', 'GOOD'),
  user('u2'),
  bot('a2-1'),
  bot('a2-2'),
  user('u3'),
  bot('a3-1'),
  bot('a3-2'),
];

function Thread(props: { messages: ConversationMessage[]; service?: Partial<AsgardServiceContextValue> }): ReactNode {
  const base = useContext(AsgardServiceContext);

  return (
    <AsgardServiceContext.Provider
      value={{
        ...base,
        sendMessageFeedback: vi.fn(),
        messages: new Map(props.messages.map(message => [message.messageId, message])),
        ...props.service,
      }}
    >
      <AsgardTemplateContextProvider>
        <ChatbotBody />
      </AsgardTemplateContextProvider>
    </AsgardServiceContext.Provider>
  );
}

function running(kind: RunKind): Partial<AsgardServiceContextValue> {
  return { runStatus: { kind, stopPhase: 'idle' }, isRunning: kind !== 'replay' };
}

function visibilities(): (string | undefined)[] {
  return Array.from(document.querySelectorAll<HTMLElement>('.asgard-message-feedback')).map(
    bar => bar.dataset.visibility,
  );
}

describe('F-043 — which feedback bars are shown', () => {
  beforeAll(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
  });

  afterEach(cleanup);
  afterAll(() => {
    vi.unstubAllGlobals();
  });

  it('R1 / R3: shows the whole latest turn and the rated reply, and keeps older unrated replies for hover', () => {
    render(<Thread messages={THREE_TURNS} />);

    expect(visibilities()).toEqual(['shown', 'on-hover', 'on-hover', 'shown', 'shown']);
  });

  it('R1: treats every reply as the latest turn when there is no user message yet', () => {
    render(<Thread messages={[bot('welcome-1'), bot('welcome-2')]} />);

    expect(visibilities()).toEqual(['shown', 'shown']);
  });

  it.each<RunKind>(['user', 'reset', 'restore', 'replay'])(
    'R2 / R12: hides only the latest turn while a %s run holds the connection',
    kind => {
      render(<Thread messages={THREE_TURNS} service={running(kind)} />);

      expect(visibilities()).toEqual(['shown', 'on-hover', 'on-hover', 'hidden', 'hidden']);
    },
  );

  it('R2: hides the latest turn while it waits for a tool-call consent', () => {
    render(
      <Thread messages={THREE_TURNS} service={{ pendingConsent: { processId: 'p1' } as ToolCallConsentEventData }} />,
    );

    expect(visibilities()).toEqual(['shown', 'on-hover', 'on-hover', 'hidden', 'hidden']);
  });

  it('keeps the latest turn shown during a nudge, which the user cannot see', () => {
    render(<Thread messages={THREE_TURNS} service={running('nudge')} />);

    expect(visibilities()).toEqual(['shown', 'on-hover', 'on-hover', 'shown', 'shown']);
  });

  it('R6: moves the unrated replies of the latest turn to hover once a new message is sent', () => {
    const { rerender } = render(<Thread messages={THREE_TURNS} />);

    rerender(<Thread messages={[...THREE_TURNS, user('u4')]} service={running('user')} />);

    expect(visibilities()).toEqual(['shown', 'on-hover', 'on-hover', 'on-hover', 'on-hover']);
  });

  it('does not start a new turn at an empty user message, which a sandbox wake leaves in the transcript (BUG-020)', () => {
    const wake: ConversationMessage = { type: 'user', messageId: 'wake', text: '', blobIds: [], time: new Date(0) };
    render(<Thread messages={[...THREE_TURNS, wake]} />);

    expect(visibilities()).toEqual(['shown', 'on-hover', 'on-hover', 'shown', 'shown']);
  });

  it('R8: keeps the bar shown while its dialog is open, also when a run starts, and lets go on cancel', () => {
    const { rerender } = render(<Thread messages={THREE_TURNS} />);

    fireEvent.click(screen.getAllByRole('button', { name: 'Good response' })[1]);
    expect(visibilities()[1]).toBe('shown');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(visibilities()[1]).toBe('on-hover');

    fireEvent.click(screen.getAllByRole('button', { name: 'Good response' })[4]);
    rerender(<Thread messages={THREE_TURNS} service={running('user')} />);
    expect(visibilities()[4]).toBe('shown');
    expect(screen.getByRole('dialog')).toBeTruthy();
  });

  it('R10: keeps the bar a direct child of the element that also holds the reply', () => {
    render(<Thread messages={[bot('a1')]} />);

    const bar = document.querySelector('.asgard-message-feedback');

    expect(bar?.previousElementSibling?.classList).toContain('asgard-text-template');
  });
});
