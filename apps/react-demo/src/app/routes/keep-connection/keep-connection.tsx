import { ReactNode, useState } from 'react';
import { Chatbot } from '@asgard-js/react';
import '@asgard-js/react/style';
import styles from './keep-connection.module.scss';

/**
 * Isolated verification route for the `keepConnectionOnUnmount` prop.
 *
 * How to verify in DevTools:
 * 1. Mount the chatbot, send a message that produces a long stream.
 * 2. Click "Unmount chatbot", then watch the `message/sse` request in the Network panel:
 *    - keepConnectionOnUnmount = true  -> a request with no response yet stays open until the response
 *      arrives, then it is cancelled. A request that already has a response is cancelled at once.
 *    - keepConnectionOnUnmount = false -> the request is cancelled at once in both cases.
 * 3. Mount the chatbot again: the reply that finished on the backend is there.
 */
export function KeepConnection(): ReactNode {
  const [mounted, setMounted] = useState(false);
  const [keepConnection, setKeepConnection] = useState(true);

  return (
    <div className={styles.keepConnection}>
      <header className={styles.header}>
        <h1>Keep Connection On Unmount</h1>
        <p>
          Verify that a message that is still on its way is not lost when the chatbot unmounts. The connection closes
          when the backend answers the send, and the backend finishes the reply in the background.
        </p>
      </header>

      <div className={styles.controls}>
        <label className={styles.toggle}>
          <input type="checkbox" checked={keepConnection} onChange={e => setKeepConnection(e.target.checked)} />
          keepConnectionOnUnmount = <strong>{String(keepConnection)}</strong>
        </label>

        <button className={styles.button} onClick={() => setMounted(m => !m)}>
          {mounted ? 'Unmount chatbot' : 'Mount chatbot'}
        </button>
      </div>

      <ol className={styles.steps}>
        <li>Mount the chatbot and send a message that produces a long stream.</li>
        <li>
          Click "Unmount chatbot" and watch the <code>message/sse</code> request in the Network panel. With the flag on,
          a request with no response yet stays open until the response arrives. In all other cases it is cancelled at
          once.
        </li>
        <li>Mount the chatbot again. The reply that finished on the backend is there.</li>
      </ol>

      {mounted && (
        <div className={styles.chatbotContainer}>
          <Chatbot
            title="Keep Connection Bot"
            config={{
              botProviderEndpoint: import.meta.env.VITE_MARKDOWN_BOT_PROVIDER_ENDPOINT,
            }}
            customChannelId="keep-connection-demo"
            keepConnectionOnUnmount={keepConnection}
            theme={{
              chatbot: {
                width: '380px',
                height: '550px',
                borderRadius: '16px',
              },
            }}
            onClose={() => setMounted(false)}
          />
        </div>
      )}
    </div>
  );
}
