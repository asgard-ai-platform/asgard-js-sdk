// @vitest-environment jsdom
import { ReactNode, useContext } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConversationBotMessage, MessageTemplateType } from '@asgard-js/core';
import { AsgardServiceContext } from '../../../context/asgard-service-context';
import { AsgardTemplateContextProvider, MessageContentRendererProps } from '../../../context/asgard-template-context';
import { ConversationMessageRenderer } from './conversation-message-renderer';

/**
 * BUILD-105 / BUG-015 — a reply keeps one text element from its first text to completion. A new element
 * would have to be laid out again, which shows raw markdown or nothing and moves the scroll position.
 */

const TEXT = '# 分析結果\n\n以**官網**居冠';

function bot(state: 'empty' | 'typing' | 'complete', text = TEXT): ConversationBotMessage {
  const typing = state !== 'complete';

  return {
    type: 'bot',
    messageId: 'm1',
    isTyping: typing,
    typingText: state === 'typing' ? text : null,
    message: {
      messageId: 'm1',
      text: typing ? '' : text,
      template: typing ? null : { type: MessageTemplateType.TEXT, text, quickReplies: [] },
    },
  } as unknown as ConversationBotMessage;
}

type HostRenderer = (props: MessageContentRendererProps) => ReactNode;

function Harness(props: {
  message: ConversationBotMessage;
  feedback?: boolean;
  renderMessageContent?: HostRenderer;
}): ReactNode {
  const base = useContext(AsgardServiceContext);

  return (
    <AsgardServiceContext.Provider value={{ ...base, sendMessageFeedback: vi.fn() }}>
      <AsgardTemplateContextProvider
        locale="zh-TW"
        enableFeedback={props.feedback ?? true}
        renderMessageContent={props.renderMessageContent}
      >
        <ConversationMessageRenderer message={props.message} />
      </AsgardTemplateContextProvider>
    </AsgardServiceContext.Provider>
  );
}

const textElement = (root: HTMLElement): Element | null => root.querySelector('[class*="text--bot"]');

afterEach(cleanup);

describe('ConversationMessageRenderer — a reply stays mounted until it completes (BUILD-105)', () => {
  it.each([true, false])('R3: keeps the rendered text when the reply completes (feedback %s)', async feedback => {
    const { container, rerender } = render(<Harness message={bot('typing')} feedback={feedback} />);

    const heading = await screen.findByRole('heading', { name: '分析結果' });
    const element = textElement(container);

    rerender(<Harness message={bot('complete')} feedback={feedback} />);

    expect(textElement(container)).toBe(element);
    expect(screen.getByRole('heading', { name: '分析結果' })).toBe(heading);
    expect(container.textContent).not.toContain('**');
  });

  it('R8: draws the feedback bar only after completion, and nothing before the first text', () => {
    const { container, rerender } = render(<Harness message={bot('empty')} />);

    expect(container.childElementCount).toBe(0);

    rerender(<Harness message={bot('typing')} />);
    expect(container.querySelector('.asgard-message-feedback')).toBeNull();

    rerender(<Harness message={bot('complete')} />);
    expect(container.querySelector('.asgard-message-feedback')).not.toBeNull();
  });

  it('R4: keeps content inside a host MessageContainer mounted across updates and completion', async () => {
    const renderMessageContent: HostRenderer = ({ message, MessageContainer }) => (
      <MessageContainer>
        <span data-testid="host">{message.type === 'bot' && (message.typingText ?? message.message.text)}</span>
      </MessageContainer>
    );
    const view = (message: ConversationBotMessage): ReactNode => (
      <Harness message={message} renderMessageContent={renderMessageContent} />
    );
    const { rerender } = render(view(bot('typing', '甲')));
    const element = screen.getByTestId('host');

    rerender(view(bot('typing', '甲乙')));
    expect(screen.getByTestId('host')).toBe(element);

    rerender(view(bot('complete', '甲乙丙')));
    expect(screen.getByTestId('host')).toBe(element);
    await waitFor(() => expect(element.textContent).toBe('甲乙丙'));
  });
});
