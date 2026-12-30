import { ReactNode, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Chatbot, type ChatbotRef, type MessageContentRendererProps, useAsgardContext } from '@asgard-js/react';
import type { ConversationMessage } from '@asgard-js/core';
import '@asgard-js/react/style';
import { DemoWrapper } from '../../components/demo-wrapper';
import styles from './empty-user-message.module.scss';

/**
 * Verification route for BUG-020: a user message without text and attachments is not drawn and does not count as the
 * user having spoken, but it stays in the data. Both shells get every message, each on its own channel.
 */
const CONFIG = {
  botProviderEndpoint: `${typeof window !== 'undefined' ? window.location.origin : ''}/mock-asgard`,
};

const THEME = { chatbot: { width: '100%', height: '100%' } };

const CONVERSATIONS = [
  {
    id: 'new',
    label: '新對話',
    expected:
      '送出空訊息後，只出現助手的開場。接著送出的一般訊息留在原位，不捲到頂端，畫面也不跟著回覆捲。捲到中間再送一次空訊息，畫面停在原處。',
  },
  {
    id: 'opened',
    label: '重新進入',
    expected: '第一個看到的是助手的開場，上方沒有空白泡泡，也沒有多出來的空隙。匯出的檔案從助手的開場開始。',
  },
  {
    id: 'attachment',
    label: '只有附件',
    expected: '看得到 orders.csv 附件。它和助手的回覆之間有一則只有空白字元的訊息，不顯示，也不留空隙。',
  },
  {
    id: 'question',
    label: '喚醒後重新進入（問卷卡）',
    expected: '問卷卡是展開的，可以選答案並送出。卡片下方沒有空白泡泡。',
  },
  {
    id: 'needs-input',
    label: '喚醒後重新進入（需要你回覆）',
    expected: '提示框的標題是「需要你回覆」，不是「已回覆」。下方沒有空白泡泡。',
  },
  {
    id: 'feedback',
    label: '喚醒後重新進入（評價列）',
    expected: '最後一則回覆的 👍／👎 一直顯示；第一則回覆的滑過才顯示。',
  },
];

function isEmpty(message: ConversationMessage): boolean {
  return message.type === 'user' && !message.text.trim() && !message.blobIds?.length && !message.blobs?.length;
}

function MessageCount(): ReactNode {
  const { messages } = useAsgardContext();
  const list = Array.from(messages?.values() ?? []);

  return (
    <span className={styles.count} data-testid="message-count">
      messages：{list.length} 則，其中空訊息 {list.filter(isEmpty).length} 則
    </span>
  );
}

function renderWithMarker({ message, renderDefaultContent }: MessageContentRendererProps): ReactNode {
  return (
    <>
      {renderDefaultContent()}
      {isEmpty(message) && <div className={styles.marker}>（空訊息：renderMessageContent 有被呼叫）</div>}
    </>
  );
}

export function EmptyUserMessageRoute(): ReactNode {
  const refs = [useRef<ChatbotRef>(null), useRef<ChatbotRef>(null)];
  // In the URL, so a page reload comes back to the same channels. Every pick starts on new ones.
  const [params, setParams] = useSearchParams();
  const [showMarker, setShowMarker] = useState(false);
  const picked = CONVERSATIONS.find(({ id }) => id === params.get('conversation')) ?? CONVERSATIONS[0];
  const channel = `${picked.id}-${params.get('run') ?? '0'}`;

  const send = (text: string): void => refs.forEach(ref => void ref.current?.serviceContext?.sendMessage?.({ text }));

  return (
    <DemoWrapper
      title="空訊息不顯示（BUG-020）"
      description="空訊息是沒有文字、也沒有附件的使用者訊息。SDK 不顯示它，也不把它當成使用者說過話，但它仍在對話資料裡。每按一次對話按鈕，都從全新的頻道開始；重新整理頁面則回到同一個頻道。"
    >
      <div className={styles.stack}>
        <div className={styles.row}>
          {CONVERSATIONS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === picked.id}
              onClick={() => setParams({ conversation: id, run: Date.now().toString(36) })}
            >
              {id === picked.id ? `● ${label}` : label}
            </button>
          ))}
        </div>
        <div className={styles.row}>
          <button type="button" onClick={() => send('')}>
            送出空訊息（讓助手先開場）
          </button>
          <button type="button" onClick={() => send('請寫一份上週訂單的分析報告。')}>
            送出一般訊息
          </button>
          <label>
            <input type="checkbox" checked={showMarker} onChange={event => setShowMarker(event.target.checked)} /> 用
            renderMessageContent 標出空訊息
          </label>
        </div>
        <p className={styles.expected}>
          <strong>應該看到：</strong>
          {picked.expected}
        </p>
        <div className={styles.shells}>
          {[375, 760].map((width, i) => (
            <section key={width} className={styles.frame} style={{ width }} data-testid={i === 0 ? 'narrow' : 'wide'}>
              <Chatbot
                key={channel}
                ref={refs[i]}
                title="訂單助手"
                locale="zh-TW"
                theme={THEME}
                config={CONFIG}
                customChannelId={`empty-message-${channel}-${width}`}
                // The opening turn is sent by hand here.
                autoResetChannel={false}
                // The mock does not delete these channels.
                showResetButton={false}
                enableExport
                renderComposerAbove={() => <MessageCount />}
                renderMessageContent={showMarker ? renderWithMarker : undefined}
              />
            </section>
          ))}
        </div>
      </div>
    </DemoWrapper>
  );
}
