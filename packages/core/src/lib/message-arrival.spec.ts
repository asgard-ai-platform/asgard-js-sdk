import { describe, expect, it, vi } from 'vitest';
import { EventType } from '../constants/enum';
import { ConversationBotMessage, FetchSseOptions, IAsgardServiceClient, SseResponse } from '../types';
import Channel from './channel';
import Conversation from './conversation';

/**
 * TASK-009 — `onMessageArrival` fires for a reply that is produced now, not for one replayed from history.
 *
 * A GET rejoin sends the history and then the live events on one connection, with no marker in between. The
 * orders below are what the dev backend sent on 2026-12-29 for a run with real `open_sandbox_file` cards.
 */

const frame = (eventType: string, fact: Record<string, unknown> = {}): SseResponse<EventType> =>
  ({ eventType, requestId: 'r', fact } as unknown as SseResponse<EventType>);

const complete = (messageId: string, extra: Record<string, unknown> = {}): SseResponse<EventType> =>
  frame(EventType.MESSAGE_COMPLETE, { messageComplete: { message: { messageId, text: messageId, ...extra } } });

const delta = (messageId: string): SseResponse<EventType> =>
  frame(EventType.MESSAGE_DELTA, { messageDelta: { message: { messageId, text: 'x' } } });

const userTurn = frame(EventType.MESSAGE_USER, { messageUser: { messageId: 'u1', text: 'hi' } });

const toolCall = (phase: 'Start' | 'Complete'): SseResponse<EventType> =>
  frame(phase === 'Start' ? EventType.TOOL_CALL_START : EventType.TOOL_CALL_COMPLETE, {
    [`toolCall${phase}`]: {
      processId: 'p',
      callSeq: 1,
      toolUseId: 't1',
      toolCall: { toolsetName: 's', toolName: 'open_sandbox_file', parameter: {} },
    },
  });

function setup(): {
  arrived: string[];
  config: Parameters<typeof Channel.create>[0];
  run: () => FetchSseOptions;
} {
  const arrived: string[] = [];
  let current: FetchSseOptions | undefined;
  const start = (_: unknown, options?: FetchSseOptions): { unsubscribe: () => void } => {
    current = options;

    return { unsubscribe: vi.fn() };
  };

  return {
    arrived,
    run: () => current as FetchSseOptions,
    config: {
      client: { fetchSse: start, rejoinSse: start } as unknown as IAsgardServiceClient,
      customChannelId: 'ch',
      conversation: new Conversation({ messages: new Map() }),
      onMessageArrival: (message: ConversationBotMessage) => arrived.push(message.messageId),
    },
  };
}

const play = (run: FetchSseOptions, frames: SseResponse<EventType>[]): void =>
  frames.forEach(f => run.onSseMessage?.(f));

describe('a turn that this client sends', () => {
  it('reports each reply once, even when the backend sends it again', () => {
    const { arrived, config, run } = setup();
    void Channel.create(config).sendMessage({ text: 'go' });

    play(run(), [complete('card-1'), toolCall('Complete'), complete('card-1'), complete('card-2')]);

    expect(arrived).toEqual(['card-1', 'card-2']);
  });

  it('leaves out subagent replies, which the conversation does not show', () => {
    const { arrived, config, run } = setup();
    void Channel.create(config).sendMessage({ text: 'go' });

    play(run(), [complete('sub-1', { parentToolUseId: 'agent-1' })]);

    expect(arrived).toEqual([]);
  });

  it('works without the callback', () => {
    const { config, run } = setup();
    void Channel.create({ ...config, onMessageArrival: undefined }).sendMessage({ text: 'go' });

    expect(() => play(run(), [complete('card-1')])).not.toThrow();
  });
});

describe('a rejoin', () => {
  it('reports nothing when the agent is not running', () => {
    const { arrived, config, run } = setup();
    void Channel.restore(config);

    play(run(), [
      userTurn,
      complete('card-1'),
      toolCall('Complete'),
      complete('text-1'),
      frame(EventType.INIT, { runInit: {} }),
      frame(EventType.DONE, { runDone: {} }),
    ]);

    expect(arrived).toEqual([]);
  });

  it('reports only what comes after the first live-only event when the agent is running', () => {
    const { arrived, config, run } = setup();
    void Channel.restore({ ...config, runState: 'RUNNING' });

    play(run(), [
      userTurn,
      complete('card-1'),
      toolCall('Complete'),
      delta('text-1'),
      complete('text-1'),
      toolCall('Start'),
      complete('card-2'),
      toolCall('Complete'),
    ]);

    expect(arrived).toEqual(['text-1', 'card-2']);
  });

  it('does not report a history message that the connection sends again later', () => {
    const { arrived, config, run } = setup();
    void Channel.restore({ ...config, runState: 'RUNNING' });

    play(run(), [complete('card-1'), delta('text-1'), complete('card-1')]);

    expect(arrived).toEqual([]);
  });

  it('treats an event type it does not know as history', () => {
    const { arrived, config, run } = setup();
    void Channel.restore({ ...config, runState: 'RUNNING' });

    play(run(), [frame('asgard.something.new'), complete('card-1')]);

    expect(arrived).toEqual([]);
  });

  it('reports the replies of the next turn', async () => {
    const { arrived, config, run } = setup();
    const restored = Channel.restore(config);
    play(run(), [complete('card-1')]);
    run().onSseCompleted?.();
    void (await restored).sendMessage({ text: 'go' });

    play(run(), [complete('card-2')]);

    expect(arrived).toEqual(['card-2']);
  });
});
