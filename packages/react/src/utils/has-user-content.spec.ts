import { describe, expect, it } from 'vitest';
import type { ConversationMessage, ConversationUserMessage } from '@asgard-js/core';
import { hasUserContent } from './has-user-content';

function user(fields: Partial<ConversationUserMessage>): ConversationUserMessage {
  return { type: 'user', messageId: 'u', text: '', time: new Date(0), ...fields };
}

describe('hasUserContent (BUG-020)', () => {
  it.each<[string, Partial<ConversationUserMessage>]>([
    ['text', { text: 'hi' }],
    ['attachment ids', { blobIds: ['b1'] }],
    ['replayed attachment metadata', { blobs: [{ blobId: 'b1' }] as ConversationUserMessage['blobs'] }],
    ['a preview that the host passed along', { filePreviewUrls: ['blob:x'] }],
    ['a document name that the host passed along', { documentNames: ['spec.pdf'] }],
  ])('is true for a user message with %s', (_, fields) => {
    expect(hasUserContent(user(fields))).toBe(true);
  });

  it('is false for a user message without any of them, and for other messages', () => {
    const empty = { blobIds: [], blobs: [], filePreviewUrls: [], documentNames: [] };

    expect(hasUserContent(user({}))).toBe(false);
    expect(hasUserContent(user({ text: ' \n', ...empty }))).toBe(false);
    expect(hasUserContent({ type: 'bot', messageId: 'b' } as ConversationMessage)).toBe(false);
  });
});
