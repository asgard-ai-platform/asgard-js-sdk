import { ReactNode, useCallback, useState } from 'react';
import { Chatbot } from '@asgard-js/react';
import { isHttpError } from '@asgard-js/core';
import '@asgard-js/react/style';
import { DemoWrapper } from '../../components/demo-wrapper';
import styles from './upload-error.module.scss';

// sdk-pm#164 — a host page wired to `onSseError`, to see what it receives when an attachment upload fails.
// The mock `/blob` picks its answer from the channel id (`BLOB_REFUSALS` in mock-server/sse-mock.ts).

const CONFIG = { botProviderEndpoint: `${window.location.origin}/mock-asgard` };

const SCENARIOS = [
  { channelId: 'upload-error-4024', label: '沒有席次（403＋4024）' },
  { channelId: 'upload-error-1001', label: '權限不足（403＋1001）' },
  { channelId: 'upload-error-500', label: '伺服器錯誤（500，回應不是 JSON）' },
  { channelId: 'upload-error-ok', label: '上傳成功' },
];

interface Received {
  isHttpError: boolean;
  status?: number;
  statusText?: string;
  body?: unknown;
  reasonCode?: number;
  message: string;
}

function readReasonCode(body: unknown): number | undefined {
  try {
    const parsed = typeof body === 'string' ? JSON.parse(body) : body;

    return parsed?.reason_code;
  } catch {
    return undefined;
  }
}

function describeError(error: unknown): Received {
  if (!isHttpError(error)) return { isHttpError: false, message: String(error) };

  const { status, statusText, body, message } = error;

  return { isHttpError: true, status, statusText, body, reasonCode: readReasonCode(body), message };
}

export function UploadErrorRoute(): ReactNode {
  const [channelId, setChannelId] = useState(SCENARIOS[0].channelId);
  const [received, setReceived] = useState<Received[]>([]);

  const onSseError = useCallback((error: unknown): void => {
    setReceived(previous => [...previous, describeError(error)]);
  }, []);

  return (
    <DemoWrapper
      title="Upload Error (TASK-006)"
      description="選一種後端回應，再上傳附件。左邊會列出這個頁面從 onSseError 收到的錯誤。後端回應是模擬的。"
    >
      <div className={styles.controls}>
        <h3>後端對上傳的回應</h3>
        {SCENARIOS.map(scenario => (
          <label key={scenario.channelId} className={styles.option}>
            <input
              type="radio"
              name="scenario"
              checked={channelId === scenario.channelId}
              onChange={() => {
                setChannelId(scenario.channelId);
                setReceived([]);
              }}
            />
            <span>{scenario.label}</span>
          </label>
        ))}

        <h3>onSseError 收到 {received.length} 次</h3>
        <div data-testid="received">
          {received.map((entry, index) => (
            <pre key={index}>{JSON.stringify(entry, null, 2)}</pre>
          ))}
        </div>
      </div>

      <div className={styles.chatbotContainer}>
        <Chatbot
          key={channelId}
          title="Upload Error"
          config={CONFIG}
          customChannelId={channelId}
          autoResetChannel={false}
          enableUpload
          enableDocumentUpload
          onSseError={onSseError}
        />
      </div>
    </DemoWrapper>
  );
}
