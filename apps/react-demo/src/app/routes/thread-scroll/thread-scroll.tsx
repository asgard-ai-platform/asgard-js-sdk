import { ReactNode, useRef, useState } from 'react';
import { Chatbot, type ChatbotRef, useAsgardContext } from '@asgard-js/react';
import '@asgard-js/react/style';
import { DemoWrapper } from '../../components/demo-wrapper';
import styles from './thread-scroll.module.scss';

/**
 * Verification route for F-042 and BUG-017: a sent message is pinned to the top, the thread follows only on request,
 * and entering a conversation lands on its end. Both shells get every message, each on its own channel.
 */
const CONFIG = {
  botProviderEndpoint: `${typeof window !== 'undefined' ? window.location.origin : ''}/mock-asgard`,
};

const THEME = { chatbot: { width: '100%', height: '100%' } };

const LONG_MESSAGE = [
  '這是昨天的會議紀錄，幫我整理重點：',
  ...Array.from({ length: 30 }, (_, i) => `${i + 1}. 第 ${i + 1} 項討論：確認負責人與完成日期。`),
].join('\n');

const SCRIPTS: { label: string; text: string }[] = [
  { label: '長回覆', text: '請寫一份完整的分析報告。' },
  { label: '短回覆', text: '謝謝' },
  { label: '很長的訊息', text: LONG_MESSAGE },
  { label: '思考與工具步驟', text: '請照步驟查資料，再寫一份報告。' },
  { label: '問卷卡', text: '先問我三個問題。' },
  { label: '說明後問卷卡', text: '先說明要注意的事，再給我三個問題。' },
  { label: '說明後單題', text: '先寫說明，最後只問一題。' },
  { label: '畫布', text: '把流程畫出來。' },
  { label: '說明後畫布', text: '先寫說明，再把流程畫出來。' },
];

const CONVERSATIONS = [
  { id: 'new', label: '新對話' },
  { id: 'new-tall-welcome', label: '新對話（很長的歡迎訊息）' },
  { id: 'existing', label: '既有對話' },
];

function ScrollState(): ReactNode {
  const { isFollowingLatest } = useAsgardContext();

  return (
    <span className={styles.state} data-testid="scroll-state">
      {isFollowingLatest ? '跟隨' : '置頂'}
    </span>
  );
}

export function ThreadScroll(): ReactNode {
  const refs = [useRef<ChatbotRef>(null), useRef<ChatbotRef>(null)];
  const [conversation, setConversation] = useState('existing');
  const [visit, setVisit] = useState(0);
  const [only, setOnly] = useState<number | null>(null);

  return (
    <DemoWrapper
      title="對話捲動（F-042、BUG-017）"
      description="送出後，剛送出的訊息停在上方，畫面不跟著回覆捲動。按「回到最新」或自己捲到底才跟隨。進入既有對話時停在最底。"
    >
      <div className={styles.stack}>
        <div className={styles.row}>
          {CONVERSATIONS.map(({ id, label }) => (
            <button key={id} type="button" onClick={() => setConversation(id)} disabled={id === conversation}>
              {label}
            </button>
          ))}
          <button type="button" onClick={() => setVisit(value => value + 1)}>
            重新進入
          </button>
          送到：
          {['兩邊', '窄', '寬'].map((label, i) => (
            <label key={label}>
              <input
                type="radio"
                name="target"
                checked={only === (i === 0 ? null : i - 1)}
                onChange={() => setOnly(i === 0 ? null : i - 1)}
              />{' '}
              {label}
            </label>
          ))}
        </div>
        <div className={styles.row}>
          {SCRIPTS.map(({ label, text }) => (
            <button
              key={label}
              type="button"
              onClick={() =>
                refs.forEach((ref, i) => {
                  if (only === null || only === i) void ref.current?.serviceContext?.sendMessage?.({ text });
                })
              }
            >
              {label}
            </button>
          ))}
        </div>
        <div className={styles.shells}>
          {[375, 760].map((width, i) => (
            <section key={width} className={styles.shell} data-testid={i === 0 ? 'narrow' : 'wide'}>
              <div className={styles.shell__frame} style={{ width }}>
                <Chatbot
                  key={`${conversation}-${visit}`}
                  ref={refs[i]}
                  title="對話捲動"
                  locale="zh-TW"
                  theme={THEME}
                  config={CONFIG}
                  customChannelId={`thread-scroll-${conversation}-${width}`}
                  renderComposerAbove={() => <ScrollState />}
                />
              </div>
            </section>
          ))}
        </div>
      </div>
    </DemoWrapper>
  );
}
