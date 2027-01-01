import { ReactNode, useCallback, useRef, useState } from 'react';
import { Chatbot, type ChatbotRef } from '@asgard-js/react';
import '@asgard-js/react/style';
import { DemoWrapper } from '../../components/demo-wrapper';
import styles from './narrow-panels.module.scss';

/**
 * Verification route for TASK-008 and TASK-010: the two built-in side panels in a shell without room for them,
 * and a card that arrives versus a card that the user clicks.
 *
 * Two shells side by side, each with its own channel and an adjustable width. The buttons sit outside the
 * shells so they still work while a panel covers the chat. The browser panel needs the local neko container
 * described on /neko-lab; without it the panel shows its connection error and the layout is the same.
 */
const CONFIG = {
  botProviderEndpoint: `${typeof window !== 'undefined' ? window.location.origin : ''}/mock-asgard`,
};

const THEME = { chatbot: { width: '100%', height: '100%' } };

const WIDTHS = [375, 639, 640, 800, 900, 1119, 1120];

interface ShellProps {
  name: string;
  initialWidth: number;
  autoRevealFile: boolean;
  autoRevealBrowser: boolean;
}

function Shell({ name, initialWidth, autoRevealFile, autoRevealBrowser }: ShellProps): ReactNode {
  const ref = useRef<ChatbotRef>(null);
  const [width, setWidth] = useState(initialWidth);
  const [fullScreen, setFullScreen] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const append = useCallback((entry: string): void => setLog(prev => [...prev, entry]), []);
  const send = (text: string): void => void ref.current?.serviceContext?.sendMessage?.({ text });

  return (
    <section className={styles.shell} data-testid={`shell-${name}`}>
      <div className={styles.row}>
        <strong>寬度 {width}px</strong>
        {WIDTHS.map(value => (
          <button key={value} type="button" onClick={() => setWidth(value)} disabled={value === width}>
            {value}
          </button>
        ))}
        <button type="button" onClick={() => setFullScreen(true)}>
          全螢幕（模擬瀏海）
        </button>
      </div>
      <div className={styles.row}>
        模擬抵達：
        {['檔案', '資料夾', '瀏覽器'].map(kind => (
          <button key={kind} type="button" onClick={() => send(kind)}>
            {kind}卡片
          </button>
        ))}
        <button type="button" onClick={() => send('同意')}>
          工具同意（4 秒後）
        </button>
      </div>
      <div className={styles.shell__frame} style={{ width }}>
        <Chatbot
          ref={ref}
          title="窄畫面示範"
          locale="zh-TW"
          theme={THEME}
          config={CONFIG}
          customChannelId={`narrow-panels-${name}`}
          className={fullScreen ? styles.safe_area : undefined}
          fullScreen={fullScreen}
          onClose={() => setFullScreen(false)}
          maintainConnectionWhenClosed
          sandboxBrowser="builtin"
          autoRevealOnOpenFileCard={autoRevealFile}
          autoRevealOnOpenBrowserCard={autoRevealBrowser}
          onSandboxOpenFile={(_, path) => append(`檔案 ${path}`)}
          onSandboxOpenFolder={(_, path) => append(`資料夾 ${path}`)}
          onSandboxOpenBrowser={sandbox => append(`瀏覽器 ${sandbox}`)}
        />
      </div>
      <div>通知消費端 {log.length} 次</div>
      <ol data-testid={`log-${name}`}>
        {log.map((entry, i) => (
          <li key={i}>{entry}</li>
        ))}
      </ol>
    </section>
  );
}

export function NarrowPanels(): ReactNode {
  const [autoRevealFile, setAutoRevealFile] = useState(true);
  const [autoRevealBrowser, setAutoRevealBrowser] = useState(false);

  return (
    <DemoWrapper
      title="窄畫面的側邊面板（TASK-008、TASK-010）"
      description="聊天框小於 640px 時，面板蓋滿聊天框；640px 以上，只開一個面板時並排。兩個面板都開時，1120px 以上才並排，不到就蓋滿、一次一個。會蓋住對話時，抵達的卡片不自動打開面板；點卡片一律打開。"
    >
      <div className={styles.stack}>
        <div className={styles.controls}>
          <label>
            <input type="checkbox" checked={autoRevealFile} onChange={e => setAutoRevealFile(e.target.checked)} />{' '}
            autoRevealOnOpenFileCard
          </label>
          <label>
            <input type="checkbox" checked={autoRevealBrowser} onChange={e => setAutoRevealBrowser(e.target.checked)} />{' '}
            autoRevealOnOpenBrowserCard
          </label>
        </div>
        <div className={styles.shells}>
          <Shell name="a" initialWidth={375} autoRevealFile={autoRevealFile} autoRevealBrowser={autoRevealBrowser} />
          <Shell name="b" initialWidth={800} autoRevealFile={autoRevealFile} autoRevealBrowser={autoRevealBrowser} />
        </div>
      </div>
    </DemoWrapper>
  );
}
