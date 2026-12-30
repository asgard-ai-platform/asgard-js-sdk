import { ConversationMessage } from '@asgard-js/core';
import { hasUserContent } from './has-user-content';

interface ExportOptions {
  customChannelId?: string;
  botName?: string;
}

export function exportConversationToMarkdown(
  messages: Map<string, ConversationMessage>,
  options?: ExportOptions,
): string {
  const { customChannelId, botName = 'AI 助理' } = options ?? {};

  // Map insertion order IS conversation order. Sorting by `time` was never reliable: on a GET rejoin the
  // whole history is stamped within the same millisecond (#422).
  const sortedMessages = Array.from(messages.values()).filter(
    message => message.type !== 'user' || hasUserContent(message),
  );

  const exportTime = new Date().toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  let markdown = '# 對話紀錄\n\n';
  markdown += `**匯出時間**: ${exportTime}\n\n`;

  if (customChannelId) {
    markdown += `**Channel ID**: \`${customChannelId}\`\n\n`;
  }

  markdown += '---\n\n';

  sortedMessages.forEach((message, index) => {
    if (message.type === 'user') {
      markdown += `**使用者**`;

      if (message.traceId) {
        markdown += ` | X-Trace-Id: \`${message.traceId}\``;
      }

      markdown += '\n\n';

      markdown += `${message.text}\n\n`;

      if (message.blobIds && message.blobIds.length > 0) {
        markdown += `*附件: ${message.blobIds.length} 個檔案*\n\n`;
      }
    } else if (message.type === 'bot') {
      markdown += `**${botName}**`;

      if (message.traceId) {
        markdown += ` | X-Trace-Id: \`${message.traceId}\``;
      }

      markdown += '\n\n';

      const text = message.message.text || message.typingText || '';
      markdown += `${text}\n\n`;
    } else if (message.type === 'error') {
      markdown += `**錯誤訊息**`;

      if (message.traceId) {
        markdown += ` | X-Trace-Id: \`${message.traceId}\``;
      }

      markdown += '\n\n';

      markdown += `**錯誤代碼**: ${message.error.code}\n\n`;
      markdown += `**錯誤訊息**: ${message.error.message}\n\n`;
    }

    // 在每個訊息之間加入分隔線（除了最後一個）
    if (index < sortedMessages.length - 1) {
      markdown += '---\n\n';
    }
  });

  return markdown;
}

export function downloadMarkdown(content: string, options?: { filename?: string; botName?: string }): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  const now = new Date();
  const dateStr = now
    .toLocaleDateString('zh-TW', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    .replace(/\//g, '-');
  const timeStr = now
    .toLocaleTimeString('zh-TW', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
    .replace(/:/g, '-');

  const botName = options?.botName || 'Bot';
  const defaultFilename = `${botName}_對話紀錄_${dateStr}_${timeStr}.md`;
  link.href = url;
  link.download = options?.filename ?? defaultFilename;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
}
