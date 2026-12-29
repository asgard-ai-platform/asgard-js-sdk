import { ReactNode, useCallback, useMemo, useRef, useState } from 'react';
import type { AsgardServiceClient, Channel } from '@asgard-js/core';
import {
  AsgardTemplateContextProvider,
  AsgardThemeScope,
  Chatbot,
  type ChatbotRef,
  FileExplorerPanel,
  createSandboxFsProviders,
  useFileExplorerController,
  useLaunchedSandboxes,
} from '@asgard-js/react';
import '@asgard-js/react/style';
import { DemoWrapper } from '../../components/demo-wrapper';
import styles from './off-explorer.module.scss';

/**
 * Verification route for TASK-009: a host that turns the built-in explorer off and places its own.
 *
 * It counts new cards and clicks apart, and shows the two editing states. The fake backend keeps a run going
 * without the page, so 長任務 (about ten seconds) can be reloaded in the middle.
 */
const CONFIG = {
  botProviderEndpoint: `${typeof window !== 'undefined' ? window.location.origin : ''}/mock-asgard`,
};

const THEME = { chatbot: { width: '100%', height: '100%' } };

const SCRIPTS = ['README', '程式', '長任務', '資料夾', '瀏覽器', '下載', '只產出檔案'];

function Host({ name, width }: { name: string; width: number }): ReactNode {
  const ref = useRef<ChatbotRef>(null);
  const controller = useFileExplorerController();
  const [conversation, setConversation] = useState('甲');
  const [present, setPresent] = useState(true);
  const [panelShown, setPanelShown] = useState(true);
  const [autoOpen, setAutoOpen] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [channel, setChannel] = useState<Channel | null>(null);
  const [client, setClient] = useState<AsgardServiceClient | null>(null);
  const sandboxes = useLaunchedSandboxes(channel);
  const customChannelId = `off-explorer-${name}-${conversation === '甲' ? 'a' : 'b'}`;
  const fs = useMemo(
    () => (client ? createSandboxFsProviders(client, { customChannelId }) : null),
    [client, customChannelId],
  );
  const append = useCallback((entry: string): void => setLog(prev => [...prev, entry]), []);
  const count = (kind: string): number => log.filter(entry => entry.startsWith(kind)).length;

  return (
    <section className={styles.host} data-testid={`host-${name}`}>
      <div className={styles.row}>
        <strong>聊天框 {width}px</strong>讓 agent：
        {SCRIPTS.map(text => (
          <button
            key={text}
            type="button"
            onClick={() => void ref.current?.serviceContext?.sendMessage?.({ text })}
            disabled={!present}
          >
            {text}
          </button>
        ))}
      </div>
      <div className={styles.row}>
        <button type="button" onClick={() => setPresent(value => !value)}>
          {present ? '離開對話' : '回到對話'}
        </button>
        <button type="button" onClick={() => setConversation(value => (value === '甲' ? '乙' : '甲'))}>
          切到對話{conversation === '甲' ? '乙' : '甲'}
        </button>
        <button type="button" onClick={() => setPanelShown(value => !value)}>
          {panelShown ? '收掉面板' : '打開面板'}
        </button>
        <label>
          <input type="checkbox" checked={autoOpen} onChange={e => setAutoOpen(e.target.checked)} />{' '}
          新卡片自動開檔（編輯中不開）
        </label>
      </div>
      <div className={styles.row} data-testid={`state-${name}`}>
        <span>新到達 {count('到達')} 次</span>
        <span>點擊 {count('點擊')} 次</span>
        <span>編輯模式：{controller.isEditing ? '是' : '否'}</span>
        <span>有未存修改：{controller.isEditingDirty ? '是' : '否'}</span>
        <span data-testid={`log-${name}`}>{log.join('、')}</span>
      </div>
      <div className={styles.stage}>
        <div className={styles.chat} style={{ width }}>
          {present && (
            <Chatbot
              key={customChannelId}
              ref={ref}
              title={`對話${conversation}`}
              locale="zh-TW"
              theme={THEME}
              config={CONFIG}
              customChannelId={customChannelId}
              fileExplorer="off"
              onChannelReady={() => {
                setChannel(ref.current?.serviceContext?.channel ?? null);
                setClient(ref.current?.serviceContext?.client ?? null);
              }}
              onSandboxOpenFile={(sandboxName, path) => {
                append(`點擊 ${sandboxName} ${path}`);
                controller.requestFile(sandboxName, path);
              }}
              onSandboxOpenFileArrival={(sandboxName, path) => {
                append(`到達 ${sandboxName} ${path}`);
                if (autoOpen && !controller.isEditing) controller.requestFile(sandboxName, path);
              }}
            />
          )}
        </div>
        {fs && panelShown && (
          <div className={styles.panel}>
            <AsgardThemeScope>
              <AsgardTemplateContextProvider locale="zh-TW">
                <FileExplorerPanel sandboxes={sandboxes} controller={controller} {...fs} />
              </AsgardTemplateContextProvider>
            </AsgardThemeScope>
          </div>
        )}
      </div>
    </section>
  );
}

export function OffExplorer(): ReactNode {
  return (
    <DemoWrapper
      title="自己擺檔案面板：新檔案卡片與編輯模式（TASK-009）"
      description="fileExplorer 設為 off。agent 推出新的開檔卡片時通知一次；重新整理、離開再回來、切換對話時，之前就有的卡片不通知。"
    >
      <div className={styles.stack}>
        <Host name="narrow" width={375} />
        <Host name="wide" width={760} />
      </div>
    </DemoWrapper>
  );
}
