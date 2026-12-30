import type { ConversationMessage } from '@asgard-js/core';

/**
 * Whether this is a user message in which the user said something: it has text or an attachment (BUG-020).
 *
 * The transcript also holds user messages without either. A host sends empty text to let the assistant speak
 * first, and the invisible turn that wakes a sandbox comes back as one on a rejoin. They stay in `messages`, but
 * they are not drawn, and they do not count as the user having spoken.
 */
export function hasUserContent(message: ConversationMessage): boolean {
  if (message.type !== 'user') return false;

  const attachments = [message.blobIds, message.blobs, message.filePreviewUrls, message.documentNames];

  return Boolean(message.text?.trim()) || attachments.some(list => list?.length);
}
