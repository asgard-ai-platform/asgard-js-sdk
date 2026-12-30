import { CSSProperties, ReactNode, useMemo } from 'react';
import clsx from 'clsx';
import { ConversationBotMessage, ConversationMessage } from '@asgard-js/core';
import { TemplateBox, TemplateBoxContent } from '../template-box';
import classes from './text-template.module.scss';
import { Time } from '../time';
import { useAsgardThemeContext } from '../../../context/asgard-theme-context';
import { BotMessageText } from './bot-message-text';
import { useAsgardContext } from '../../../context';
import { isQuestionResolved } from '../question-template/is-question-resolved';
import { UserMessageText } from './user-message-text';
import { hasUserContent } from '../../../utils/has-user-content';

interface TextTemplateProps {
  message: ConversationMessage;
}

export function TextTemplate(props: TextTemplateProps): ReactNode {
  const { message } = props;

  const theme = useAsgardThemeContext();
  const { botMessage } = theme;
  const { messages } = useAsgardContext();

  const isBot = message.type === 'bot';
  // One component draws the reply while it streams and after it completes, so completion updates the same
  // elements instead of mounting new ones (BUG-015).
  const isStreaming = isBot && message.isTyping;
  const messageText = (isStreaming ? message.typingText : (message as ConversationBotMessage)?.message?.text) || '';

  const rootStyle = theme?.template?.TextMessageTemplate?.style;

  // Only the `tool-call` branch below still reads this — the bot branch delegates to `BotMessageText` and the
  // user branch to `UserMessageText`, each reading its own theme fields.
  const styles = useMemo<CSSProperties>(
    () => ({
      color: theme?.chatbot?.primaryComponent?.secondaryColor || theme?.template?.TextMessageTemplate?.style?.color,
      backgroundColor: botMessage?.unsentBackgroundColor,
    }),
    [theme, botMessage],
  );

  if (message.type === 'error') return null;

  if (message.type === 'user') {
    if (!hasUserContent(message)) return null;

    return (
      <TemplateBox
        className="asgard-text-template asgard-text-template--user"
        type="user"
        direction="horizontal"
        style={rootStyle}
      >
        <UserMessageText>{message.text}</UserMessageText>
        <Time time={message.time} />
      </TemplateBox>
    );
  }

  // At this point, message is either 'bot' or 'tool-call' type. A streaming reply has no quick replies,
  // references or actions yet.
  const botConversationMessage = isBot && !isStreaming ? message : undefined;

  // Check if this is an empty message (no text but may have references or quick replies)
  const hasText = messageText.trim() !== '';
  const references = botConversationMessage?.message.template?.references;
  const quickReplies = botConversationMessage?.message.template?.quickReplies;
  const hasReferences = !!references?.length;
  const hasQuickReplies = !!quickReplies?.length;
  const isEmptyMessage = !hasText;

  // If no text and no references and no quick replies, don't render anything
  if (isEmptyMessage && !hasReferences && !hasQuickReplies) {
    return null;
  }

  // Empty message with references or quick replies: render the auxiliary content without bot chrome.
  if (isEmptyMessage) {
    return (
      <TemplateBox
        className={clsx('asgard-text-template', 'asgard-text-template--bot', 'asgard-text-template--empty')}
        type="bot"
        direction="horizontal"
        style={rootStyle}
        isEmpty
      >
        <TemplateBoxContent
          quickReplies={quickReplies}
          references={references}
          message={botConversationMessage}
          isEmpty
        />
      </TemplateBox>
    );
  }

  return (
    <TemplateBox
      className="asgard-text-template asgard-text-template--bot"
      type="bot"
      direction="horizontal"
      style={rootStyle}
    >
      <TemplateBoxContent quickReplies={quickReplies} references={references} message={botConversationMessage}>
        {isBot ? (
          <BotMessageText
            className={classes['text--bot-default']}
            streaming={isStreaming}
            // F-041: same rule as the question card — once a user message follows, the moment has passed.
            answered={isQuestionResolved(Array.from(messages?.values() ?? []), message.messageId)}
          >
            {messageText}
          </BotMessageText>
        ) : (
          <div className={clsx(classes.text, classes['text--bot'], classes['text--bot-default'])} style={styles}>
            {messageText}
          </div>
        )}
      </TemplateBoxContent>
    </TemplateBox>
  );
}
