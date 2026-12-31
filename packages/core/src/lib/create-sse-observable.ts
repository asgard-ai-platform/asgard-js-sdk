import { Observable } from 'rxjs';
import { EventSourceMessage, fetchEventSource } from '@microsoft/fetch-event-source';
import { FetchSsePayload, SseResponse } from '../types';
import { HttpError } from '../types/http-error';
import { EventType } from '../constants/enum';

interface CreateSseObservableOptions {
  endpoint: string;
  apiKey?: string;
  debugMode?: boolean;
  /** POST dispatches a run; GET is the transcript cold-start rejoin (F-014). Defaults to POST. */
  method?: 'GET' | 'POST';
  /** Only sent for POST; a GET rejoin carries its params in the URL. */
  payload?: FetchSsePayload;
  customHeaders?: Record<string, string>;
  /** The backend answered with a 2xx, so it has the request. Called again on every reconnect. */
  onOpen?: () => void;
}

export function createSseObservable(options: CreateSseObservableOptions): Observable<SseResponse<EventType>> {
  const { endpoint, apiKey, payload, debugMode, customHeaders, onOpen } = options;
  const method = options.method ?? 'POST';

  return new Observable<SseResponse<EventType>>(subscriber => {
    const controller = new AbortController();
    let currentTraceId: string | undefined;
    // Whether a resumable cursor exists — set once any event carries an `id:`. `@microsoft/fetch-event-source`
    // tracks that `id:` and replays it as the `Last-Event-ID` header on its native reconnect (F-002).
    let hasCursor = false;
    // Set by this observable's teardown: the consumer deliberately let go (unsubscribe on unmount,
    // channel switch, or the legacy stop fallback). Distinguishes "we cut it" from "it broke" (F-023
    // AC10) — an intentional abort must never be reported as an error nor trigger the reconnect below.
    let disposed = false;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...customHeaders,
    };

    if (apiKey) {
      headers['X-API-KEY'] = apiKey;
    }

    // Preserve any query already on the endpoint (e.g. the GET rejoin's `custom_channel_id`) and add
    // `is_debug` on top, rather than overwriting the search string.
    const url = new URL(endpoint);

    if (debugMode) {
      url.searchParams.set('is_debug', 'true');
    }

    fetchEventSource(url.toString(), {
      method,
      headers,
      body: method === 'POST' && payload ? JSON.stringify(payload) : undefined,
      signal: controller.signal,
      /**
       * Keep the connection open while the tab is hidden. Do not remove this (TASK-007). The library's
       * default closes the connection when the tab is hidden and opens it again when the tab is visible:
       * - Before the first `id:` there is no cursor, so the second request is a new POST and the backend
       *   gets the same message twice. A cold sandbox can take more than 10 seconds to send that `id:`.
       * - A page that was opened in a hidden tab gets two connections at once when the tab is shown, and
       *   the reply is assembled from both.
       * https://github.com/Azure/fetch-event-source/issues/17#issuecomment-1525904929
       */
      openWhenHidden: true,
      onopen: async response => {
        if (!response.ok) {
          let body: unknown;
          try {
            body = await response.json();
          } catch {
            try {
              body = await response.text();
            } catch {
              body = null;
            }
          }

          subscriber.error(new HttpError(response.status, response.statusText, body));
          controller.abort();
        } else {
          currentTraceId = response.headers.get('X-Trace-Id') ?? undefined;
          onOpen?.();
        }
      },
      onmessage: (esm: EventSourceMessage) => {
        // A non-empty `id:` is the resume cursor; from here a mid-stream drop can be resumed (F-002).
        if (esm.id) hasCursor = true;

        const data = JSON.parse(esm.data) as SseResponse<EventType>;

        if (currentTraceId) {
          data.traceId = currentTraceId;
        } else if (data.requestId) {
          data.traceId = data.requestId;
          if (!currentTraceId) {
            currentTraceId = data.requestId;
          }
        }

        subscriber.next(data);
      },
      onclose: () => {
        subscriber.complete();
      },
      onerror: err => {
        // The consumer aborted on purpose (F-023 AC10). The in-flight fetch rejects with an
        // AbortError, which is not a failure of the stream — swallow it: no `subscriber.error`, and no
        // reconnect (returning here would schedule a retry, resurrecting a connection we just dropped).
        // Throwing is what tells @microsoft/fetch-event-source to stop for good.
        if (disposed) throw err;

        // A cursor exists → let @microsoft/fetch-event-source run its native Last-Event-ID reconnect:
        // returning without throwing tells the library to retry (obeying the server `retry:`), and it
        // replays the last `id:` as `Last-Event-ID`, so the backend resumes from the cursor with no
        // re-dispatch (F-002 / UC-003).
        if (hasCursor) return;

        // No cursor yet (failure before 200, or no `id:` received) → do NOT reconnect: an empty-cursor
        // POST would be re-dispatched as a new run. Surface the error to the caller instead (F-002 / UC-004).
        subscriber.error(err);
        controller.abort();
        throw err;
      },
    });

    return (): void => {
      disposed = true;
      controller.abort();
    };
  });
}
