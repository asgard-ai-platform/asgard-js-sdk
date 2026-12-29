import { ReactNode, useCallback, useEffect, useMemo, useRef } from 'react';
import { ConversationMessage, resolveSandboxUri } from '@asgard-js/core';
import { useAsgardContext } from '../../context/asgard-service-context';
import { useLaunchedSandboxes } from '../../hooks/use-derived-state';
import { useSandboxWake } from '../../hooks/use-sandbox-wake';
import { FileExplorerController } from '../../hooks/use-file-explorer-controller';
import { useAsgardTemplateContext } from '../../context/asgard-template-context';
import { t } from '../../i18n';
import { FileExplorerPanel } from '../file-explorer/file-explorer-panel';
import { createSandboxFsProviders } from '../file-explorer/create-sandbox-fs-providers';
import { FolderTreeIcon } from '../file-explorer/icons';
import styles from './chatbot-file-explorer.module.scss';

/**
 * Collect every `uri` action string carried by a bot message's template (F-021 AC9 arrival scan). Covers
 * the attachment chip (default / download action) and the button / carousel card actions — the same
 * surfaces `dispatchUriAction` handles on click.
 */
function collectUris(message: ConversationMessage): string[] {
  if (message.type !== 'bot') return [];

  const template = message.message.template as
    | {
        type?: string;
        attachments?: Array<{ defaultAction?: unknown; downloadAction?: unknown }>;
        buttons?: Array<{ action?: unknown }>;
        columns?: Array<{ buttons?: Array<{ action?: unknown }> }>;
      }
    | undefined;
  if (!template) return [];

  const uris: string[] = [];
  const pushAction = (action: unknown): void => {
    if (
      action &&
      typeof action === 'object' &&
      'uri' in action &&
      typeof (action as { uri: unknown }).uri === 'string'
    ) {
      uris.push((action as { uri: string }).uri);
    }
  };

  template.attachments?.forEach(a => {
    pushAction(a.defaultAction);
    pushAction(a.downloadAction);
  });
  template.buttons?.forEach(b => pushAction(b.action));
  template.columns?.forEach(c => c.buttons?.forEach(b => pushAction(b.action)));

  return uris;
}

/** The files that a message's `open-file` cards point at, each one once (TASK-009). */
export function openFileTargets(message: ConversationMessage): { sandboxName: string; absolutePath: string }[] {
  return [...new Set(collectUris(message))].flatMap(uri => {
    const intent = resolveSandboxUri(uri);

    return intent?.kind === 'open-file' ? [{ sandboxName: intent.sandboxName, absolutePath: intent.absolutePath }] : [];
  });
}

/**
 * Arrival-side of the reveal intents (F-021 AC9 notify-not-force, F-034 AC8): scan the conversation for
 * `open-file` and `open-folder` `sandbox://` cards and fire the matching handler once per (message, uri) —
 * on arrival, without a click. Renders nothing. Must live inside the service context (reads `conversation`).
 *
 * The two kinds are routed to two handlers rather than one handler plus a flag, for the same reason the
 * backend ships two uri actions: their destinations are not interchangeable.
 */
export function FileExplorerArrivalBridge({
  onFileIntent,
  onFolderIntent,
}: {
  onFileIntent: (sandboxName: string, absolutePath: string) => void;
  onFolderIntent: (sandboxName: string, absolutePath: string) => void;
}): ReactNode {
  const { conversation } = useAsgardContext();
  const seen = useRef<Set<string>>(new Set());

  useEffect(() => {
    const messages = conversation?.messages;
    if (!messages) return;

    for (const message of messages.values()) {
      for (const uri of collectUris(message)) {
        const intent = resolveSandboxUri(uri);
        if (intent?.kind !== 'open-file' && intent?.kind !== 'open-folder') continue;

        const key = `${message.messageId}:${uri}`;
        if (seen.current.has(key)) continue;

        seen.current.add(key);
        const fire = intent.kind === 'open-folder' ? onFolderIntent : onFileIntent;
        fire(intent.sandboxName, intent.absolutePath);
      }
    }
  }, [conversation, onFileIntent, onFolderIntent]);

  return null;
}

/** Header folder toggle (F-021 AC6) — sits right of the ChannelTitle; toggles the built-in aside. */
export function FileExplorerToggle({ controller }: { controller: FileExplorerController }): ReactNode {
  const { locale = 'en-US' } = useAsgardTemplateContext();

  return (
    <button
      type="button"
      className={`${styles.toggle} ${controller.open ? styles.toggleActive : ''}`}
      onClick={controller.toggle}
      aria-label={t(locale, 'header.fileExplorer')}
      aria-pressed={controller.open}
      title={t(locale, 'header.fileExplorer')}
    >
      <FolderTreeIcon size={18} />
    </button>
  );
}

/**
 * The sandbox edge server's own per-file write limit (`FileWriteMaxBytes`).
 *
 * Supplied here rather than inside the shared upload queue on purpose: F-031 AC17 keeps cap, concurrency
 * and copy injected so one orchestrator can serve both a sandbox and a SourceSet volume (which streams in
 * chunks and has no cap at all). That constraint is on the orchestrator, not on a host that knows which
 * backend it is talking to — and this aside always talks to a sandbox.
 *
 * Overridable through `<Chatbot fileExplorerMaxUploadBytes>` so a policy change on the server does not
 * require an SDK release. Note the deployed limit is still lower than this pending `asgard-core#230`;
 * anything between the two is caught by the server's own 413 and reported as such, which is the safe
 * direction to be wrong in — a cap set too low would reject files the volume would have taken.
 */
export const SANDBOX_MAX_UPLOAD_BYTES = 64 * 1024 * 1024;

/**
 * The built-in File Explorer aside (F-021 AC6). Reads the live channel + client from context, drives the
 * panel from `launchedSandboxes$` (F-019) and the shared controller, and wires the core fs client.
 */
export function ChatbotFileExplorerAside({
  controller,
  basePath,
  maxUploadBytes = SANDBOX_MAX_UPLOAD_BYTES,
}: {
  controller: FileExplorerController;
  basePath?: string;
  maxUploadBytes?: number;
}): ReactNode {
  const { client, channel, customChannelId, isRunning, pendingConsent } = useAsgardContext();
  const sandboxes = useLaunchedSandboxes(channel);
  // F-038 — the channel's one shared wake: a wake started from a download card shows here at once, and the
  // button joins a wake already in flight instead of sending a second nudge. No sandbox name — this empty
  // state does not know which one is coming, so any sandbox appearing counts.
  const { phase: wakePhase, wake } = useSandboxWake();
  const handleWake = useCallback(async (): Promise<void> => {
    await wake();
  }, [wake]);
  // A sandbox whose fs calls keep failing is dropped from the dropdown (AC5); metadata stays authoritative.
  // `customChannelId` is the sandbox relay's ownership proof (`SandboxChannelScope`): without it a relay
  // such as `asgard-freyr-api` answers `400` for every fs call, so the aside would open onto an error.
  const providers = useMemo(
    () =>
      client
        ? createSandboxFsProviders(client, {
            onSandboxUnreachable: name => channel?.dropSandbox(name),
            customChannelId,
          })
        : null,
    [client, channel, customChannelId],
  );

  if (!providers) return null;

  return (
    <FileExplorerPanel
      sandboxes={sandboxes}
      controller={controller}
      listDir={providers.listDir}
      readFile={providers.readFile}
      saveFile={providers.saveFile}
      watchFile={providers.watchFile}
      mkdir={providers.mkdir}
      remove={providers.remove}
      copy={providers.copy}
      move={providers.move}
      upload={providers.upload}
      // Without `uploadMany` the panel falls back to the single-file `upload`, whose signature carries
      // neither `createOnly` nor `signal` — so the batch degrades to concurrency 1, overwrites silently
      // instead of asking, and cannot be interrupted. Consumers assembling their own `FileExplorer.Provider`
      // pass the whole `providers` object and never saw this; the built-in aside listed props by hand.
      uploadMany={providers.uploadMany}
      maxUploadBytes={maxUploadBytes}
      download={providers.download}
      onNudge={handleWake}
      wakePhase={wakePhase}
      // A nudge is a turn, so the channel refuses one while a run holds it (F-023 AC6) — and this
      // empty state is on screen during exactly that window, between the send and the sandbox coming up.
      // #409 — core refuses a nudge while a consent prompt is pending (#407), and `isRunning` is false
      // by then (the consent frame precedes the run terminal), so it alone leaves the button live.
      nudgeDisabled={isRunning || pendingConsent !== null}
      onClose={controller.closeExplorer}
      chrome="flush"
      basePath={basePath}
    />
  );
}
