/**
 * Reported by the `sendMessage` of `@asgard-js/react` when the `Channel` does not exist yet: the SDK is
 * still waiting for `GET /channel/metadata`, or the channel was closed. Nothing was sent and nothing was
 * added to the thread. Unlike `ChannelBusyError`, no run is in flight — wait for `onChannelReady`.
 */
export class ChannelNotReadyError extends Error {
  constructor() {
    super('Cannot send a message before the channel is ready.');
    this.name = 'ChannelNotReadyError';
  }
}

export function isChannelNotReadyError(error: unknown): error is ChannelNotReadyError {
  return error instanceof ChannelNotReadyError;
}
