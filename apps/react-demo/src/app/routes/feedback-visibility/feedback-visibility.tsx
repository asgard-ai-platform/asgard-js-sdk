import { ReactNode, useState } from 'react';
import { Chatbot } from '@asgard-js/react';
import '@asgard-js/react/style';
import { DemoWrapper } from '../../components/demo-wrapper';
import styles from './feedback-visibility.module.scss';

// F-043 — when the 👍 / 👎 bar can be seen. The mock replays the ticket's three turns (rated, unrated with two
// replies, latest with two replies), and every message sent here is answered with two replies.
const config = {
  botProviderEndpoint: `${typeof window !== 'undefined' ? window.location.origin : ''}/mock-asgard`,
};

const WIDE_THEME = { chatbot: { width: '100%', height: '100%' } };

export function FeedbackVisibilityRoute(): ReactNode {
  const [enableFeedback, setEnableFeedback] = useState(true);

  return (
    <DemoWrapper
      title="舊回覆的評價列滑過才顯示（F-043）"
      description="第一輪已評，一直顯示；第二輪沒評過，滑過或用 Tab 移到才顯示；第三輪是最新一輪，結束後一直顯示。送出任何訊息，agent 會分兩則回覆。"
    >
      <div className={styles.stack}>
        <label>
          <input
            type="checkbox"
            checked={enableFeedback}
            onChange={(event): void => setEnableFeedback(event.target.checked)}
          />{' '}
          enableFeedback
        </label>
        <div className={styles.stage}>
          <div className={styles.narrow}>
            <Chatbot
              title="保固諮詢"
              config={config}
              customChannelId="feedback-visibility-demo-narrow"
              locale="zh-TW"
              enableFeedback={enableFeedback}
            />
          </div>
          <div className={styles.wide}>
            <Chatbot
              title="保固諮詢"
              config={config}
              customChannelId="feedback-visibility-demo-wide"
              locale="zh-TW"
              theme={WIDE_THEME}
              enableFeedback={enableFeedback}
            />
          </div>
        </div>
      </div>
    </DemoWrapper>
  );
}
