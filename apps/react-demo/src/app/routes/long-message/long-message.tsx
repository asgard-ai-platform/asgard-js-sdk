import { ReactNode, useEffect, useState } from 'react';
import { ConversationMessage, EventType } from '@asgard-js/core';
import { Chatbot } from '@asgard-js/react';
import '@asgard-js/react/style';
import { DemoWrapper } from '../../components/demo-wrapper';
import styles from './long-message.module.scss';

// asgard-sdk-pm#145 — a replayed conversation with a broken 20,000-paragraph bot message used to block the
// main thread for seconds on every mount. The SDK now renders a finished bot text message 200 lines at a
// time. This route replays such a conversation in both shells and reports the long tasks seen since the
// last mount, so the cost can be compared before and after the change.

const config = {
  botProviderEndpoint: `${typeof window !== 'undefined' ? window.location.origin : ''}/mock-asgard`,
};

const time = new Date();

function bot(messageId: string, text: string): ConversationMessage {
  return {
    type: 'bot',
    messageId,
    eventType: EventType.MESSAGE_COMPLETE,
    isTyping: false,
    typingText: null,
    message: { messageId, text } as never,
    time,
    raw: '',
  };
}

function numbered(count: number, prefix: string, separator: string): string {
  return Array.from({ length: count }, (_, i) => `${prefix} ${i + 1}`).join(separator);
}

// The shape from the issue: one sentence repeated as separate paragraphs (blank line between them), so each
// one is its own sibling `<p>`. 20,000 paragraphs are 39,999 lines.
const BROKEN = numbered(20_000, 'court。', '\n\n');

const INIT_MESSAGES: ConversationMessage[] = [
  { type: 'user', messageId: 'u1', text: '幫我整理這週的 PR', time },
  bot('b1', `這週有 150 行的清單（沒超過上限，整則照舊顯示）：\n\n${numbered(150, '- PR #', '\n')}`),
  { type: 'user', messageId: 'u2', text: '再列一次完整的 commit', time },
  bot('b2', `500 行（按兩次「顯示更多」畫完）：\n${numbered(500, 'commit', '\n')}`),
  { type: 'user', messageId: 'u3', text: '繼續', time },
  bot('b3', BROKEN),
  { type: 'user', messageId: 'u4', text: '怎麼了？', time },
  bot('b4', '抱歉，上一則回覆出錯了。'),
  { type: 'user', messageId: 'u5', text: '列出這次要上線的項目', time },
  bot('b5', `這次要上線的項目：\n${numbered(450, '項目', '\n')}\n[NEEDS_INPUT]: 要先上哪一區？\n以上是全部項目。`),
];

const WIDE_THEME = { chatbot: { width: '100%', height: '100%' } };

interface LongTaskLog {
  count: number;
  longest: number;
  total: number;
}

const EMPTY_LOG: LongTaskLog = { count: 0, longest: 0, total: 0 };

// `since` is taken when the remount is requested: the long task of a mount ends before any effect of the
// new tree runs, so the observer needs `buffered` and a start time to tell this mount's tasks from older ones.
function useLongTasks(since: number): LongTaskLog {
  const [log, setLog] = useState<LongTaskLog>(EMPTY_LOG);

  useEffect(() => {
    setLog(EMPTY_LOG);
    if (typeof PerformanceObserver === 'undefined') return;

    const observer = new PerformanceObserver(list => {
      const durations = list
        .getEntries()
        .filter(entry => entry.startTime >= since)
        .map(entry => entry.duration);

      if (durations.length === 0) return;

      setLog(prev => ({
        count: prev.count + durations.length,
        longest: Math.max(prev.longest, ...durations),
        total: prev.total + durations.reduce((sum, d) => sum + d, 0),
      }));
    });

    observer.observe({ type: 'longtask', buffered: true });

    return (): void => observer.disconnect();
  }, [since]);

  return log;
}

export function LongMessageRoute(): ReactNode {
  const [mount, setMount] = useState({ key: 0, since: 0 });
  const log = useLongTasks(mount.since);

  return (
    <DemoWrapper
      title="Long Bot Message in Batches (asgard-sdk-pm#145)"
      description="完成的 bot 文字訊息超過 200 行時，SDK 只畫前 200 行，按「顯示更多」每次多畫 200 行。串流中的訊息不截斷。"
    >
      <div className={styles.stack}>
        <div className={styles.legend}>
          <ul>
            <li>第 1 則：150 行，沒超過上限，沒有按鈕。</li>
            <li>第 2 則：500 行，按兩次「顯示更多」畫完。</li>
            <li>第 3 則：壞掉的訊息，20,000 段「court。」（39,999 行）。</li>
            <li>在輸入框隨便打一句送出：串流一則 300 行的回覆。串流中整則顯示，結束後截在第 200 行。</li>
            <li>打「程式」送出：回覆裡的程式碼區塊跨過第 200 行，截斷點落在程式碼中間。</li>
            <li>
              最後一則：[NEEDS_INPUT]: 在第 452
              行。還沒畫到那一行時，「需要你回覆」在按鈕下面；按兩次「顯示更多」後回到原位。
            </li>
            <li>
              打「確認」送出：串流一則 [NEEDS_INPUT]: 在最後一行的長回覆。打「範例」送出：跨過第 200
              行的程式碼區塊裡也有一個標記，那個不算。
            </li>
          </ul>
          <div className={styles.measure}>
            <button type="button" onClick={(): void => setMount(m => ({ key: m.key + 1, since: performance.now() }))}>
              重新掛上兩個 Chatbot
            </button>
            <span className={styles.result} data-testid="long-task-log">
              掛上後的 long task：{log.count} 個，最長 {Math.round(log.longest)} ms，合計 {Math.round(log.total)} ms
            </span>
          </div>
        </div>

        <div className={styles.stage}>
          <div className={styles.chatbotWide}>
            <div className={styles.sizeLabel}>寬版 —— 消費端（Mimir / Sindri / Odin）實際的掛法</div>
            <div className={styles.wideBox}>
              <Chatbot
                key={`wide-${mount.key}`}
                title="Workbench 助手"
                config={config}
                customChannelId="long-message-demo"
                initMessages={INIT_MESSAGES}
                inputPlaceholder="輸入你的問題"
                locale="zh-TW"
                theme={WIDE_THEME}
              />
            </div>
          </div>

          <div className={styles.chatbotNarrow}>
            <div className={styles.sizeLabel}>窄版 375×640 —— SDK 預設 theme</div>
            <div className={styles.narrowBox}>
              <Chatbot
                key={`narrow-${mount.key}`}
                title="Workbench 助手"
                config={config}
                customChannelId="long-message-demo-narrow"
                initMessages={INIT_MESSAGES}
                inputPlaceholder="輸入你的問題"
                locale="zh-TW"
              />
            </div>
          </div>
        </div>
      </div>
    </DemoWrapper>
  );
}
