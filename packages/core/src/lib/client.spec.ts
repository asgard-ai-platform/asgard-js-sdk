import { afterEach, describe, expect, it, vi } from 'vitest';
import AsgardServiceClient from './client';
import { isHttpError } from '../types/http-error';

// F-015 — channelMetadata is the join-init existence + restore gate: GET /channel/metadata?custom_channel_id=…
// 200 → parsed metadata, 404 → null (does not exist), any other error → throw (never "not exists").

function fakeResponse(status: number, body: unknown): Response {
  const statusText = status === 404 ? 'Not Found' : status >= 500 ? 'Internal Server Error' : 'OK';

  return {
    status,
    ok: status >= 200 && status < 300,
    statusText,
    json: async () => body,
    text: async () => (typeof body === 'string' ? body : JSON.stringify(body)),
  } as unknown as Response;
}

function makeClient(): AsgardServiceClient {
  return new AsgardServiceClient({
    botProviderEndpoint: 'https://api.example.com/ns/x/bot-provider/y',
    apiKey: 'test-key',
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('AsgardServiceClient.channelMetadata (F-015)', () => {
  it('R1/R2: 200 with a `{ data }` envelope → parsed metadata; GET with the custom_channel_id query + api key', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      fakeResponse(200, {
        data: { title: '訂單查詢', runState: 'IDLE', lastActivityAt: '2026-07-15T00:00:00Z' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const meta = await makeClient().channelMetadata('ch-1');

    expect(meta).toEqual({
      title: '訂單查詢',
      runState: 'IDLE',
      lastActivityAt: '2026-07-15T00:00:00Z',
      launchedSandboxes: [],
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.example.com/ns/x/bot-provider/y/channel/metadata?custom_channel_id=ch-1');
    expect(init.method).toBe('GET');
    expect(init.headers['X-API-KEY']).toBe('test-key');
  });

  it('R2: 200 with a bare body (no envelope) → parsed; a RUNNING channel is reported as such', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(200, { title: null, runState: 'RUNNING' })));

    const meta = await makeClient().channelMetadata('ch-2');

    expect(meta).toEqual({ title: null, runState: 'RUNNING', lastActivityAt: undefined, launchedSandboxes: [] });
  });

  it('R1: 404 → null (channel does not exist)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(404, 'channel not found')));

    expect(await makeClient().channelMetadata('missing')).toBeNull();
  });

  it('R6: a non-404 error (5xx) throws an HttpError and is never surfaced as "not exists"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(500, 'boom')));

    await expect(makeClient().channelMetadata('ch-3')).rejects.toSatisfy(
      (err: unknown) => isHttpError(err) && err.status === 500,
    );
  });

  it('R6: a network rejection propagates (not swallowed into null)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    await expect(makeClient().channelMetadata('ch-4')).rejects.toThrow('network down');
  });

  // F-019 / UC-032 — the metadata decode must whitelist-pass `launchedSandboxes` (mapping the five backend
  // fields) instead of silently dropping it.
  it('F-019: decodes launchedSandboxes, mapping the five backend fields', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        fakeResponse(200, {
          data: {
            title: null,
            runState: 'IDLE',
            launchedSandboxes: [
              {
                sandboxName: 'sbx-1',
                sandboxBlueprintName: 'analysis',
                workingDirectory: '/home/user/work',
                editorServerEnabled: true,
                browserEnabled: false,
              },
            ],
          },
        }),
      ),
    );

    const metadata = await makeClient().channelMetadata('ch-5');

    expect(metadata?.launchedSandboxes).toEqual([
      {
        sandboxName: 'sbx-1',
        sandboxBlueprintName: 'analysis',
        workingDirectory: '/home/user/work',
        editorServerEnabled: true,
        browserEnabled: false,
      },
    ]);
  });

  it('F-019: an absent launchedSandboxes (old backend) decodes to an empty array', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(200, { title: null, runState: 'IDLE' })));

    const metadata = await makeClient().channelMetadata('ch-6');

    expect(metadata?.launchedSandboxes).toEqual([]);
  });
});

// F-032 — deleteChannel is the explicit "end this conversation" call: DELETE /channel?custom_channel_id=…
// Any 2xx (the backend answers 204, and does so for an id that never existed) resolves; everything else
// throws. There is deliberately no 404 special case — unlike suspendChannel, this endpoint never answers
// one, and swallowing a status would let a failed teardown pass for a completed one.
describe('AsgardServiceClient.deleteChannel (F-032)', () => {
  it('R1: DELETEs {base}/channel with the custom_channel_id query and the api key header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(204, ''));
    vi.stubGlobal('fetch', fetchMock);

    await expect(makeClient().deleteChannel('ch-1')).resolves.toBeUndefined();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.example.com/ns/x/bot-provider/y/channel?custom_channel_id=ch-1');
    expect(init.method).toBe('DELETE');
    expect(init.headers['X-API-KEY']).toBe('test-key');
  });

  it('R1: the channel id is url-encoded into the query, not concatenated raw', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(204, ''));
    vi.stubGlobal('fetch', fetchMock);

    await makeClient().deleteChannel('tenant a/ch#1');

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.example.com/ns/x/bot-provider/y/channel?custom_channel_id=tenant+a%2Fch%231',
    );
  });

  it('R1: a non-2xx rejects with an HttpError carrying the status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(500, 'teardown failed')));

    const error = await makeClient()
      .deleteChannel('ch-2')
      .catch((e: unknown) => e);

    expect(isHttpError(error)).toBe(true);
    expect(isHttpError(error) && error.status).toBe(500);
  });

  it('R1: a network failure rejects rather than resolving as "deleted"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    await expect(makeClient().deleteChannel('ch-3')).rejects.toThrow('network down');
  });
});

// F-039 — clearChannel resets the conversation but keeps the Channel Home files, blobs and allow-list:
// POST /channel/clear?custom_channel_id=… Same success rule as deleteChannel: any 2xx (the edge answers
// 204, a BFF relay may answer 200 with a body), and no 404 special case — a 404 means the relay route is
// missing (an absent channel answers 2xx), so swallowing it would report a clear that never happened.
describe('AsgardServiceClient.clearChannel (F-039)', () => {
  it('R1: POSTs {base}/channel/clear with the custom_channel_id query and the api key header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(204, ''));
    vi.stubGlobal('fetch', fetchMock);

    await expect(makeClient().clearChannel('ch-1')).resolves.toBeUndefined();

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.example.com/ns/x/bot-provider/y/channel/clear?custom_channel_id=ch-1');
    expect(init.method).toBe('POST');
    expect(init.headers['X-API-KEY']).toBe('test-key');
  });

  it('R1: the channel id is url-encoded into the query, not concatenated raw', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(204, ''));
    vi.stubGlobal('fetch', fetchMock);

    await makeClient().clearChannel('tenant a/ch#1');

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.example.com/ns/x/bot-provider/y/channel/clear?custom_channel_id=tenant+a%2Fch%231',
    );
  });

  it('R1: a relay answering 200 with a body resolves without the body being read', async () => {
    const response = fakeResponse(200, { data: { cleared: true } });
    const json = vi.spyOn(response, 'json');
    const text = vi.spyOn(response, 'text');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

    await expect(makeClient().clearChannel('ch-2')).resolves.toBeUndefined();

    expect(json).not.toHaveBeenCalled();
    expect(text).not.toHaveBeenCalled();
  });

  it('R2: a 404 (relay route missing) rejects with an HttpError instead of passing for "cleared"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(404, 'not found')));

    const error = await makeClient()
      .clearChannel('ch-3')
      .catch((e: unknown) => e);

    expect(isHttpError(error)).toBe(true);
    expect(isHttpError(error) && error.status).toBe(404);
  });

  it('R1: a non-2xx rejects with an HttpError carrying the status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(500, 'clear failed')));

    const error = await makeClient()
      .clearChannel('ch-4')
      .catch((e: unknown) => e);

    expect(isHttpError(error)).toBe(true);
    expect(isHttpError(error) && error.status).toBe(500);
  });

  it('R1: a network failure rejects rather than resolving as "cleared"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));

    await expect(makeClient().clearChannel('ch-5')).rejects.toThrow('network down');
  });
});

// F-020 / UC-034 — generateSandboxBrowserOpenUrl POSTs to the sandbox browser open-url endpoint and returns
// the one-time openURL. Contract confirmed against asgard-core edgeserver GenerateSandboxBrowserOpenUrl:
// POST {botProviderEndpoint}/sandbox/{sandbox_name}/browser/open-url, path params only, { data: { openURL } }.
describe('AsgardServiceClient.generateSandboxBrowserOpenUrl (F-020)', () => {
  it('POSTs to the browser open-url endpoint and returns data.openURL', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(fakeResponse(200, { data: { openURL: 'https://neko.example.com/t/abc' } }));
    vi.stubGlobal('fetch', fetchMock);

    const url = await makeClient().generateSandboxBrowserOpenUrl('sbx-1');

    expect(url).toBe('https://neko.example.com/t/abc');

    const [reqUrl, init] = fetchMock.mock.calls[0];
    expect(reqUrl).toBe('https://api.example.com/ns/x/bot-provider/y/sandbox/sbx-1/browser/open-url');
    expect(init.method).toBe('POST');
    expect(init.headers['X-API-KEY']).toBe('test-key');
  });

  it('accepts a bare body without the { data } envelope', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(200, { openURL: 'https://neko.example.com/t/xyz' })));

    expect(await makeClient().generateSandboxBrowserOpenUrl('sbx-2')).toBe('https://neko.example.com/t/xyz');
  });

  it('url-encodes the sandbox name in the path', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(fakeResponse(200, { data: { openURL: 'https://neko.example.com/t/1' } }));
    vi.stubGlobal('fetch', fetchMock);

    await makeClient().generateSandboxBrowserOpenUrl('sbx a');

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.example.com/ns/x/bot-provider/y/sandbox/sbx%20a/browser/open-url',
    );
  });

  it('throws when the response is not ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(500, 'boom')));

    await expect(makeClient().generateSandboxBrowserOpenUrl('sbx-3')).rejects.toThrow();
  });
});

// F-035 — createSandboxBrowserSession mints the streaming credentials the SDK-rendered panel connects with.
// Contract: POST {botProviderEndpoint}/sandbox/{sandbox_name}/browser/session → { data: { wsUrl, token } }.
// Sibling of generateSandboxBrowserOpenUrl above and deliberately *not* a replacement for it: that one hands
// a one-time URL to a new tab (UC-034, kept as the fallback), this one hands a socket to our own renderer.
describe('AsgardServiceClient.createSandboxBrowserSession (F-035)', () => {
  it('POSTs to the browser session endpoint and returns data.wsUrl / data.token', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(fakeResponse(200, { data: { wsUrl: 'wss://neko.example.com/api/ws', token: 'tok-1' } }));
    vi.stubGlobal('fetch', fetchMock);

    const session = await makeClient().createSandboxBrowserSession('sbx-1');

    expect(session).toEqual({ wsUrl: 'wss://neko.example.com/api/ws', token: 'tok-1' });

    const [reqUrl, init] = fetchMock.mock.calls[0];
    expect(reqUrl).toBe('https://api.example.com/ns/x/bot-provider/y/sandbox/sbx-1/browser/session');
    expect(init.method).toBe('POST');
    expect(init.headers['X-API-KEY']).toBe('test-key');
  });

  it('accepts a bare body without the { data } envelope', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(fakeResponse(200, { wsUrl: 'wss://neko.example.com/api/ws', token: 'tok-2' })),
    );

    expect(await makeClient().createSandboxBrowserSession('sbx-2')).toEqual({
      wsUrl: 'wss://neko.example.com/api/ws',
      token: 'tok-2',
    });
  });

  it('url-encodes the sandbox name in the path', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { data: { wsUrl: 'wss://n/api/ws', token: 't' } }));
    vi.stubGlobal('fetch', fetchMock);

    await makeClient().createSandboxBrowserSession('sbx a');

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.example.com/ns/x/bot-provider/y/sandbox/sbx%20a/browser/session',
    );
  });

  it('throws when the response is not ok', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(500, 'boom')));

    await expect(makeClient().createSandboxBrowserSession('sbx-3')).rejects.toThrow();
  });

  // A half-credential is worse than none: the call resolves, and the failure surfaces one layer down as a
  // WebSocket that will not open — an error that points at the network rather than at this response.
  it.each([
    ['token', { wsUrl: 'wss://neko.example.com/api/ws' }],
    ['wsUrl', { token: 'tok-4' }],
    ['both', {}],
  ])('throws when the response is missing %s', async (_missing, data) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(200, { data })));

    await expect(makeClient().createSandboxBrowserSession('sbx-4')).rejects.toThrow(
      /did not contain both wsUrl and token/,
    );
  });

  // The method keeps a `getBaseEndpoint()` null guard, same as generateSandboxBrowserOpenUrl — but it is
  // unreachable through the public constructor, which is the real guarantee that no call can ever build a
  // `null/sandbox/...` url. Asserting the constructor states what actually holds; asserting the guard would
  // only describe a branch no caller can enter.
  it('cannot be reached without an endpoint, because the constructor refuses one', () => {
    expect(() => new AsgardServiceClient({} as ConstructorParameters<typeof AsgardServiceClient>[0])).toThrow(
      /Either endpoint or botProviderEndpoint must be provided/,
    );
  });

  it('derives the session url from the deprecated endpoint option too (§2.4 compatibility)', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { data: { wsUrl: 'wss://n/api/ws', token: 't' } }));
    vi.stubGlobal('fetch', fetchMock);

    await new AsgardServiceClient({
      endpoint: 'https://api.example.com/ns/x/bot-provider/y/message/sse',
    }).createSandboxBrowserSession('sbx-5');

    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.example.com/ns/x/bot-provider/y/sandbox/sbx-5/browser/session',
    );
  });
});

// F-021 / UC-037 — sandbox fs client methods (Cycle 1: list / read / write). Contract confirmed against
// asgard-core edgeserver: GET fs/list (JSON), GET fs/file (raw octet-stream + X-Total-Bytes/X-Truncated),
// PUT fs/file (multipart form-data → { data: { bytesWritten } }).

function blobResponse(status: number, body: string, headers: Record<string, string> = {}): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    statusText: status >= 500 ? 'Internal Server Error' : 'OK',
    headers: { get: (k: string): string | null => headers[k] ?? null },
    blob: async () => new Blob([body]),
    text: async () => String(body),
  } as unknown as Response;
}

describe('AsgardServiceClient sandbox fs (F-021)', () => {
  it('sandboxFsList: GET fs/list?path=… → decoded entries + truncated', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      fakeResponse(200, {
        data: {
          entries: [{ name: 'report.md', isDir: false, sizeBytes: 12, mtimeUnix: 1700000000, mode: 420 }],
          truncated: false,
        },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await makeClient().sandboxFsList('sbx-1', '/home/user');

    expect(result).toEqual({
      entries: [{ name: 'report.md', isDir: false, sizeBytes: 12, mtimeUnix: 1700000000, mode: 420 }],
      truncated: false,
    });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.example.com/ns/x/bot-provider/y/sandbox/sbx-1/fs/list?path=%2Fhome%2Fuser');
    expect(init.method).toBe('GET');
    expect(init.headers['X-API-KEY']).toBe('test-key');
  });

  it('sandboxFsRead: GET fs/file → blob content + X-Total-Bytes / X-Truncated', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(blobResponse(200, 'hello', { 'X-Total-Bytes': '5', 'X-Truncated': 'false' }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await makeClient().sandboxFsRead('sbx-1', '/home/user/report.md');

    expect(result.totalBytes).toBe(5);
    expect(result.truncated).toBe(false);
    expect(await result.content.text()).toBe('hello');
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://api.example.com/ns/x/bot-provider/y/sandbox/sbx-1/fs/file?path=%2Fhome%2Fuser%2Freport.md',
    );
  });

  it('sandboxFsRead: forwards offset_bytes / limit_bytes and reads X-Truncated=true', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(blobResponse(200, 'par', { 'X-Total-Bytes': '100', 'X-Truncated': 'true' }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await makeClient().sandboxFsRead('sbx-1', '/f.txt', { offsetBytes: 0, limitBytes: 3 });

    expect(result.truncated).toBe(true);
    expect(result.totalBytes).toBe(100);
    expect(fetchMock.mock.calls[0][0]).toContain('offset_bytes=0');
    expect(fetchMock.mock.calls[0][0]).toContain('limit_bytes=3');
  });

  // F-038 — the download card shows "X / Y" while a chunked body streams in (no Content-Length; `X-Total-Bytes`
  // arrives ahead of the body). Without `limit_bytes` the read goes to EOF.
  it('sandboxFsRead: reports progress chunk by chunk and sends no limit when onProgress is given', async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller): void {
        ['ab', 'cde', 'f'].forEach(part => controller.enqueue(encoder.encode(part)));
        controller.close();
      },
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(stream, { status: 200, headers: { 'X-Total-Bytes': '8' } }));
    vi.stubGlobal('fetch', fetchMock);
    const progress: [number, number | null][] = [];

    const result = await makeClient().sandboxFsRead('sbx-1', '/w/a.pdf', {
      onProgress: (received, total) => progress.push([received, total]),
    });

    expect(progress).toEqual([
      [0, 8],
      [2, 8],
      [5, 8],
      [6, 8],
    ]);
    // A short body is the caller's to judge (incomplete download) — the read itself does not throw.
    expect(result.content.size).toBe(6);
    expect(result.totalBytes).toBe(8);
    expect(fetchMock.mock.calls[0][0]).not.toContain('limit_bytes');
  });

  it('sandboxFsWrite: PUT fs/file multipart → bytesWritten', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { data: { bytesWritten: 5 } }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await makeClient().sandboxFsWrite('sbx-1', '/home/user/report.md', 'hello');

    expect(result).toEqual({ bytesWritten: 5 });

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(
      'https://api.example.com/ns/x/bot-provider/y/sandbox/sbx-1/fs/file?path=%2Fhome%2Fuser%2Freport.md',
    );
    expect(init.method).toBe('PUT');
    expect(init.body).toBeInstanceOf(FormData);
  });

  it('sandboxFsWrite: forwards mode / create_only', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { data: { bytesWritten: 1 } }));
    vi.stubGlobal('fetch', fetchMock);

    await makeClient().sandboxFsWrite('sbx-1', '/f.txt', 'x', { mode: 420, createOnly: true });

    const url = fetchMock.mock.calls[0][0];
    expect(url).toContain('mode=420');
    expect(url).toContain('create_only=true');
  });

  it('sandboxFsList: throws on a non-ok response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(500, 'boom')));

    await expect(makeClient().sandboxFsList('sbx-1', '/x')).rejects.toThrow();
  });
});

// F-021 Cycle 2 — sandbox fs mutation client methods. Contract verified against asgard-core develop
// (dev-1.16.34): stat (JSON), mkdir/item/all/move → { data: null }, copy → { data: { bytesCopied } }.
describe('AsgardServiceClient sandbox fs mutations (F-021 Cycle 2)', () => {
  const base = 'https://api.example.com/ns/x/bot-provider/y/sandbox/sbx-1/fs';

  it('sandboxFsStat: GET fs/stat?path= → decoded stat', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          fakeResponse(200, { data: { exists: true, isDir: false, sizeBytes: 12, mtimeUnix: 1700000000, mode: 420 } }),
        ),
    );

    const stat = await makeClient().sandboxFsStat('sbx-1', '/f.txt');

    expect(stat).toEqual({
      exists: true,
      isDir: false,
      sizeBytes: 12,
      mtimeUnix: 1700000000,
      mode: 420,
      etag: undefined,
    });
  });

  it('sandboxFsMkdir: POST fs/mkdir?path=', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { data: null }));
    vi.stubGlobal('fetch', fetchMock);

    await makeClient().sandboxFsMkdir('sbx-1', '/home/new');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${base}/mkdir?path=%2Fhome%2Fnew`);
    expect(init.method).toBe('POST');
    expect(init.headers['X-API-KEY']).toBe('test-key');
  });

  it('sandboxFsRemove: DELETE fs/item?path=', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { data: null }));
    vi.stubGlobal('fetch', fetchMock);

    await makeClient().sandboxFsRemove('sbx-1', '/f.txt');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${base}/item?path=%2Ff.txt`);
    expect(init.method).toBe('DELETE');
  });

  it('sandboxFsRemoveAll: DELETE fs/all?path=', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { data: null }));
    vi.stubGlobal('fetch', fetchMock);

    await makeClient().sandboxFsRemoveAll('sbx-1', '/dir');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(`${base}/all?path=%2Fdir`);
    expect(init.method).toBe('DELETE');
  });

  it('sandboxFsCopy: POST fs/copy?src=&dst=&overwrite → bytesCopied', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { data: { bytesCopied: 34 } }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await makeClient().sandboxFsCopy('sbx-1', '/a.txt', '/b.txt', { overwrite: true });

    expect(result).toEqual({ bytesCopied: 34 });
    const url = fetchMock.mock.calls[0][0];
    expect(url).toContain('src=%2Fa.txt');
    expect(url).toContain('dst=%2Fb.txt');
    expect(url).toContain('overwrite=true');
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
  });

  it('sandboxFsMove: POST fs/move?src=&dst=', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse(200, { data: null }));
    vi.stubGlobal('fetch', fetchMock);

    await makeClient().sandboxFsMove('sbx-1', '/a.txt', '/sub/a.txt');

    const url = fetchMock.mock.calls[0][0];
    expect(url).toBe(`${base}/move?src=%2Fa.txt&dst=%2Fsub%2Fa.txt`);
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
  });

  it('sandboxFsMkdir: throws on a non-ok response', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(500, 'boom')));

    await expect(makeClient().sandboxFsMkdir('sbx-1', '/x')).rejects.toThrow();
  });
});

describe('AsgardServiceClient.uploadFile (sdk-pm#164)', () => {
  const file = new File(['x'], 'x.txt', { type: 'text/plain' });

  it.each([4024, 1001])('R1: a 403 rejects with an HttpError whose body carries reason_code %i', async reasonCode => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 403,
        statusText: 'Forbidden',
        text: async () => JSON.stringify({ reason_code: reasonCode, success: false }),
      }),
    );

    const error = await makeClient()
      .uploadFile(file, 'ch-1')
      .catch((e: unknown) => e);

    if (!isHttpError(error)) throw new Error('expected an HttpError');

    expect(error.status).toBe(403);
    expect(error.statusText).toBe('Forbidden');
    expect(JSON.parse(String(error.body)).reason_code).toBe(reasonCode);
  });

  it('R1: an unreadable error body still rejects with the status', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        statusText: 'Bad Gateway',
        text: async () => {
          throw new Error('stream closed');
        },
      }),
    );

    const error = await makeClient()
      .uploadFile(file, 'ch-1')
      .catch((e: unknown) => e);

    expect(isHttpError(error) && error.status).toBe(502);
    expect(isHttpError(error) && error.body).toBeUndefined();
  });

  it('R5: a 2xx resolves with the parsed body, unchanged', async () => {
    const body = { isSuccess: true, data: [{ blobId: 'b1' }], error: null, errorCode: null };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(200, body)));

    await expect(makeClient().uploadFile(file, 'ch-1')).resolves.toEqual(body);
  });
});
