import { ReactNode, useCallback, useRef, useState } from 'react';
import { Chatbot, type ChatbotRef, useAsgardContext } from '@asgard-js/react';
import '@asgard-js/react/style';
import { DemoWrapper } from '../../components/demo-wrapper';
import styles from './slow-join.module.scss';

/**
 * Verification route for asgard-js-sdk#535: the mock answers `GET /channel/metadata` after 10 seconds, so there is
 * time to type, attach a file and try to send before the channel exists.
 */
const CONFIG = {
  botProviderEndpoint: `${typeof window !== 'undefined' ? window.location.origin : ''}/mock-asgard`,
};

const THEME = { chatbot: { width: '100%', height: '100%' } };

const CONVERSATIONS = [
  { id: 'existing', label: '既有對話' },
  { id: 'new', label: '新對話' },
  { id: 'error', label: '載入失敗' },
];

function ChannelState(): ReactNode {
  const { channel, isConnecting } = useAsgardContext();

  return <span className={styles.state}>{!channel ? '載入中' : isConnecting ? '接收訊息中' : '可以送出'}</span>;
}

function Shell({ conversation, width }: { conversation: string; width: number }): ReactNode {
  const ref = useRef<ChatbotRef>(null);
  const [log, setLog] = useState<string[]>([]);
  // Stable: the SDK asks for the metadata again when `onSseError` changes, which would restart the 10 seconds.
  const onSseError = useCallback((error: unknown): void => {
    setLog(lines => [...lines, `onSseError：${error instanceof Error ? error.name : String(error)}`]);
  }, []);
  const onMessageSent = useCallback((): void => setLog(lines => [...lines, 'onMessageSent']), []);

  return (
    <section className={styles.shell} style={{ width }}>
      <button type="button" onClick={() => void ref.current?.serviceContext?.sendMessage?.({ text: '產品送出的訊息' })}>
        由產品呼叫 sendMessage
      </button>
      <pre className={styles.log}>{log.length ? log.join('\n') : '（還沒有通知）'}</pre>
      <div className={styles.shell__frame}>
        <Chatbot
          ref={ref}
          title="載入很慢的對話"
          locale="zh-TW"
          theme={THEME}
          config={CONFIG}
          customChannelId={`slow-join-${conversation}-${width}`}
          autoResetChannel={false}
          enableUpload
          enableDocumentUpload
          inputPlaceholder="輸入訊息"
          onSseError={onSseError}
          onMessageSent={onMessageSent}
          renderComposerAbove={() => <ChannelState />}
        />
      </div>
    </section>
  );
}

export function SlowJoinRoute(): ReactNode {
  const [conversation, setConversation] = useState('existing');
  const [visit, setVisit] = useState(0);

  return (
    <DemoWrapper
      title="載入中送出訊息（#535）"
      description="進入對話後，前 10 秒是載入中。這時可以打字和加附件，但不能送出；載完後，同一份草稿可以直接送出。"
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
        </div>
        <div className={styles.shells}>
          {[375, 760].map(width => (
            <Shell key={`${conversation}-${visit}-${width}`} conversation={conversation} width={width} />
          ))}
        </div>
      </div>
    </DemoWrapper>
  );
}
