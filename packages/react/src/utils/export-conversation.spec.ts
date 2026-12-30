import { describe, expect, it } from 'vitest';
import type { ConversationMessage } from '@asgard-js/core';
import { exportConversationToMarkdown } from './export-conversation';

function user(messageId: string, text: string, blobIds: string[] = []): ConversationMessage {
  return { type: 'user', messageId, text, blobIds, time: new Date(0) };
}

describe('exportConversationToMarkdown', () => {
  it('leaves out a user message without text and attachments, with its separator (BUG-020)', () => {
    const messages = [user('empty', ''), user('q1', 'hello'), user('file', '', ['b1']), user('wake', ' ')];
    const markdown = exportConversationToMarkdown(new Map(messages.map(message => [message.messageId, message])));
    const [, ...entries] = markdown.split('---\n\n');

    expect(entries).toEqual(['**使用者**\n\nhello\n\n', '**使用者**\n\n\n\n*附件: 1 個檔案*\n\n']);
  });
});
