import {
  forwardRef,
  ForwardedRef,
  MutableRefObject,
  ReactNode,
  CSSProperties,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import { ClientConfig, ConversationMessage, ResetMode } from '@asgard-js/core';
import { AsgardThemeContextProvider, AsgardThemeContextValue } from '../../context/asgard-theme-context';
import {
  AsgardServiceContextProvider,
  AsgardServiceContextValue,
  AsgardTemplateContextProvider,
  AsgardTemplateContextValue,
  AsgardAppInitializationContextProvider,
  AsgardServiceContextProviderProps,
  FileDropContextProvider,
  useFileDropContext,
  SendMessageParams,
} from '../../context';
import { AuthState } from '@asgard-js/core';
import clsx from 'clsx';
import { ApiKeyInput } from './api-key-input';
import { ChatHeaderHost } from './chat-header/chat-header-host';
import { ChatHeaderAction, ChatHeaderRendererArgs } from './chat-header';
import { ChatbotBody } from './chatbot-body';
import { ChatbotFooter } from './chatbot-footer';
import { ChatbotContainer } from './chatbot-container/chatbot-container';
import { RunIndicatorSlot } from './running-indicator';
import { ServiceErrorState } from './service-error-state';
import { DropZoneOverlay } from './drop-zone-overlay/drop-zone-overlay';
import { SandboxLaunchHud } from './sandbox-launch-hud';
import { ChatbotFileExplorerAside, FileExplorerArrivalBridge, openFileTargets } from './chatbot-file-explorer';
import { SandboxDownloadProvider } from '../sandbox-download/sandbox-download-context';
import { ChatbotSandboxBrowserAside, SandboxBrowserArrivalBridge } from './chatbot-sandbox-browser';
import { useSandboxBrowserController } from '../../hooks/use-sandbox-browser-controller';
import { useFileExplorerController } from '../../hooks/use-file-explorer-controller';
import { ToolCallConsentGate } from '../tool-call-consent';
import { Locale, t } from '../../i18n';
import { useNarrowShell } from './use-narrow-shell';
import styles from './chatbot.module.scss';

export interface ChatbotProps extends AsgardTemplateContextValue {
  className?: string;
  style?: CSSProperties;
  /** The bot name. Since F-022 it is the unified `ChatHeader`'s main line; the channel title (F-016) is its subtitle. */
  title?: string;
  /** Extra header nodes rendered as custom action cells on the unified `ChatHeader`, before reset / close. */
  customActions?: ReactNode[];
  /**
   * First-class header actions API (F-022 / UC-041). Rendered on the unified `ChatHeader` after the
   * built-in File Explorer toggle + `customActions` and before reset / close. Each supports `active`
   * (toggle highlight), `busy` (spinner), `disabled`, and `render()` for a fully custom cell.
   */
  headerActions?: ChatHeaderAction[];
  theme?: Partial<AsgardThemeContextValue>;
  config: ClientConfig;
  customChannelId: string;
  initMessages?: ConversationMessage[];
  /** Seed for the channel-title store (F-016) — e.g. from `GET /channel/metadata` (wired by F-015). `null` = unnamed. */
  channelTitle?: string | null;
  onSseMessage?: AsgardServiceContextProviderProps['onSseMessage'];
  fullScreen?: boolean;
  avatar?: string;
  /**
   * @deprecated Since F-003 the run-in-progress cue is a connection-bound indicator at the
   * thread↔input seam (see `RunningIndicator`), not a per-message typing placeholder. This prop no
   * longer renders anything and will be removed in a future major.
   */
  botTypingPlaceholder?: string;
  inputPlaceholder?: string;
  enableLoadConfigFromService?: boolean;
  enableUpload?: boolean;
  enableExport?: boolean;
  enableDocumentUpload?: boolean;
  /**
   * Restrict which image MIME types can be uploaded when `enableUpload` is on.
   * When provided, it overrides the default list entirely — the values are used
   * as-is for both the file picker `accept` and validation (you may include
   * types outside the SDK's default list). When omitted, all default image
   * types are accepted.
   */
  allowedImageMimeTypes?: string[];
  /**
   * Restrict which document MIME types can be uploaded when
   * `enableDocumentUpload` is on. When provided, it overrides the default list
   * entirely — the values are used as-is for both the file picker `accept` and
   * validation (you may include types outside the SDK's default list). When
   * omitted, all default document types are accepted.
   */
  allowedDocumentMimeTypes?: string[];
  maintainConnectionWhenClosed?: boolean;
  asyncInitializers?: Record<string, () => Promise<unknown>>;
  onReset?: () => void;
  /**
   * What the header's reset button (and `resetChannel()`) does before the opening turn (F-039). Defaults
   * to `'delete'` — the behavior before this prop existed.
   *
   * - `'delete'` — `DELETE {base}/channel`: deletes the conversation **and** the channel's files (Channel
   *   Home `/work`, uploaded attachments) and tears the Sandbox down. The next turn is a brand-new channel.
   * - `'clear'` — `POST {base}/channel/clear`: clears the conversation only; the Channel Home files and
   *   uploaded attachments are **kept** and the Sandbox restarts onto the same files. The button reads
   *   "Clear conversation (keep files)".
   *
   * Both modes look the same on screen: the button is busy (`isResetting`) for the whole wait (up to
   * about a minute while a Sandbox stops), then the conversation clears and the agent greets first. On
   * failure no opening turn is sent and the conversation stays as it was. Neither asks for confirmation.
   * This picks the meaning only; use `showResetButton` to hide the button.
   */
  resetMode?: ResetMode;
  /**
   * Whether the header shows the reset button. Defaults to `true`. Affects the button only — a
   * programmatic `resetChannel()` still works (and still follows `resetMode`) when it is hidden.
   */
  showResetButton?: boolean;
  onClose?: () => void;
  loadingComponent?: ReactNode;
  defaultLinkTarget?: '_blank' | '_self' | '_parent' | '_top';

  /** Host override for a `sandbox://<name>/open-browser` card (F-020); if set the SDK defers to it. */
  onSandboxOpenBrowser?: (sandboxName: string) => void;
  /** Host handler for a `sandbox://<name>/open-file` card (F-020) — the File Explorer destination (F-021). */
  onSandboxOpenFile?: (sandboxName: string, absolutePath: string) => void;
  /**
   * Called when the agent pushes a new `open-file` card, without a click (TASK-009) — for a host that places its
   * own explorer with `fileExplorer="off"` and wants to open or announce the file. Never called for a click; that
   * is `onSandboxOpenFile`. It is called whatever `fileExplorer` is set to, and it opens nothing by itself.
   *
   * Once per card. A card counts as new only when it is produced while the conversation is open: cards that were
   * already there when the user reloads, comes back or switches conversation are not reported. If the agent is
   * still running at that moment, the cards it produces afterwards are.
   *
   * To leave a file the user is editing alone, check `isEditing` on the explorer controller.
   */
  onSandboxOpenFileArrival?: (sandboxName: string, absolutePath: string) => void;
  /**
   * Host handler for a `sandbox://<name>/open-folder` card (F-034) — the File Explorer **tree** destination:
   * the directory is unfolded and selected, and nothing is read or watched. Separate from `onSandboxOpenFile`
   * because a directory cannot go through the viewer at all (the backend refuses `fs/file` and `fs/watch`).
   */
  onSandboxOpenFolder?: (sandboxName: string, absolutePath: string) => void;
  /** Where the default open-browser handler opens the one-time URL (F-020). Defaults to `_blank`. */
  sandboxBrowserOpenTarget?: '_blank' | '_self' | '_parent' | '_top';
  /**
   * Tooltip on the action cards that cannot work in preview mode (F-040). With `botProviderEndpoint: 'skip'` there
   * is no channel, so `sandbox://` open-browser / open-file / open-folder / download-file cards and old
   * `channel-home://` download cards still render, but disabled, with this line on hover / focus. Defaults to the
   * localized "This item can't be opened", which deliberately gives no reason; pass your own sentence to say why
   * (e.g. that this is a shared, read-only conversation). Used as-is for every `locale` — translate it yourself.
   */
  disabledActionTooltip?: string;
  /**
   * Replace the "save" step of a `sandbox://<name>/download-file` card (F-038) — by default the blob is handed
   * to the browser through `<a download>`, named after the path's basename. Pass this where that does nothing
   * (e.g. some WebViews). Only the save step: waking the sandbox, waiting for it and reading the file stay with
   * the SDK, because the wake must remain the channel's one shared wake.
   */
  saveDownloadedFile?: (blob: Blob, fileName: string) => void;

  /**
   * Built-in File Explorer side panel (F-021). `'builtin'` (default) is the stock layout of AC6 — a folder
   * toggle on the header, opening a right-side aside. `'off'` opts out of both so the consumer can place the
   * exported `<FileExplorerPanel>` wherever it likes (AC7). The cards then reach that panel only through the host:
   * wire `onSandboxOpenFile` / `onSandboxOpenFolder` for clicks, and `onSandboxOpenFileArrival` for new cards.
   */
  fileExplorer?: 'builtin' | 'off';
  /**
   * Whether an arriving `open-file` **or** `open-folder` card auto-reveals the built-in aside (F-021 AC9,
   * F-034 AC8). Defaults to true; a mid-edit dirty file suppresses the yank (AC10). The name predates the
   * folder card and is kept for compatibility — one flag, because "may a card pull the panel out" is one question.
   *
   * About arrival only: a card that the user clicks always opens the aside. In a shell narrower than 640px,
   * where the aside covers the chat, an arriving card never opens it, whatever this is set to (TASK-008).
   */
  autoRevealOnOpenFileCard?: boolean;
  /** Override the File Explorer tree root (absolute path) instead of the sandbox `workingDirectory` (F-021 AC2). */
  fileExplorerBasePath?: string;
  /**
   * Per-file upload cap for the built-in aside, in bytes. Defaults to the sandbox edge server's own
   * limit; supply your own when that policy changes, rather than waiting on an SDK release.
   */
  fileExplorerMaxUploadBytes?: number;

  /**
   * Built-in sandbox browser side panel (F-035). `'builtin'` shows a header toggle and a right-side aside
   * that renders the sandbox's browser over WebRTC; `'off'` (default) opts out so the consumer can place
   * the exported `<SandboxBrowserPanel>` itself. Either way an `open-browser` card reaches the panel
   * through the shared controller.
   *
   * Defaults to `'off'`, unlike `fileExplorer`: this panel opens a live media stream, so turning it on is
   * a decision a consumer makes rather than inherits. When it is `'off'` **and** no `onSandboxOpenBrowser`
   * is wired, an `open-browser` card keeps its original behavior of fetching a one-time URL and opening a
   * new tab (UC-034), which stays supported rather than becoming a dead card.
   */
  sandboxBrowser?: 'builtin' | 'off';
  /**
   * Whether an arriving `open-browser` card auto-opens the built-in browser aside. Defaults to false —
   * the counterpart of `autoRevealOnOpenFileCard`, with the opposite default for the same reason the panel
   * itself is opt-in: a card scrolling past should not prise the chat column in half and start a stream.
   *
   * About arrival only, and never in a shell narrower than 640px — see `autoRevealOnOpenFileCard`.
   */
  autoRevealOnOpenBrowserCard?: boolean;

  // Auth state props
  authState?: AuthState;
  onApiKeySubmit?: (apiKey: string) => Promise<void>;
  /**
   * @deprecated Use {@link onSseError} instead; this never fires for the first-party client.
   *
   * `@asgard-js/core` has never constructed the `{ isAuthError, isBotProviderError }` shape — the string
   * `isAuthError` does not appear anywhere in `packages/core/src`. So against `AsgardServiceClient` a real
   * 401 / 403 arrives as a plain `HTTP 403: Forbidden`, every entrance's shape check returns `null`, and
   * only `onSseError` is called. A consumer who wired this up got a callback that stays silent forever,
   * with nothing to indicate they had wired the wrong one.
   *
   * Kept, not removed: a custom `IAsgardServiceClient` that throws that shape still reaches it, and the
   * behaviour is unchanged by this deprecation. Scheduled for removal in the next major (#459 §2).
   */
  onAuthError?: (error: { isAuthError: boolean; isBotProviderError: boolean; errorDetail?: unknown }) => void;

  /** Callback fired when SSE connection encounters an error */
  onSseError?: (error: unknown) => void;

  /**
   * Fired once per tool-call consent reply the backend has accepted, with the answers that were sent
   * (`toolCallId` + `ALLOW_ONCE` / `ALLOW_ALWAYS` / `DENY_ONCE`) — including the ones the consent card
   * gives without prompting. Runs before the resumed run's first frame reaches `onSseMessage`; a refused
   * reply never fires it. See `UseChannelProps.onToolCallConsentReply` for the full contract.
   */
  onToolCallConsentReply?: AsgardServiceContextProviderProps['onToolCallConsentReply'];

  /**
   * Built-in tool-call consent modal. `'builtin'` (default) mounts it. `'off'` mounts nothing, so the
   * consumer can render its own consent UI anywhere inside the chatbot (for example in
   * `renderComposerAbove`) from `useToolCallConsentQueue()`, which keeps the same queue the built-in modal
   * runs on. With `'off'` that hook has to be mounted: nothing else answers a consent batch.
   */
  toolCallConsent?: 'builtin' | 'off';

  /**
   * Callback to modify outbound params before they hit the wire. Fires for
   * both regular `sendMessage` and tool-call consent reply (Allow / Deny on
   * the consent modal). For consent reply, `params.text` is always `''` and
   * `params.blobIds` is `undefined` — only the resulting `payload` is
   * forwarded; `text` / `blobIds` from the return are dropped on that path.
   */
  onBeforeSendMessage?: (params: SendMessageParams) => SendMessageParams;

  /** Callback fired after a message has been sent */
  onMessageSent?: () => void;

  /**
   * Fired once the chat channel is ready to accept messages. Triggered after
   * the underlying Channel instance is created and the imperative ref has
   * been updated, which guarantees calling
   * `ref.current.serviceContext.sendMessage` from inside the callback works.
   *
   * Re-fires when the channel is replaced (e.g. after `resetChannel`). Use a
   * guard ref in the consumer if the work should only happen once.
   */
  onChannelReady?: () => void;

  /**
   * Custom header renderer (F-022 / UC-043 L3 escape hatch). The renderer owns the whole heading bar,
   * and receives the same args as `<ChatHeader>`'s own L3 slot:
   *
   * - `actions` — everything the stock bar would have rendered, in order: the built-in File Explorer
   *   toggle (when `fileExplorer: 'builtin'`), export (when enabled), `customActions`, `headerActions`,
   *   reset, close. Rendering them is the renderer's job; ignoring one drops it.
   * - `renderDefault` — draws the stock bar, so "I only want to add one button" does not require
   *   rebuilding the whole thing.
   *
   * Return `null` to hide the bar. Use `useAsgardContext()` inside the renderer for runtime state
   * (`resetChannel`, `isResetting`, `avatar`, `channelTitle`, ...) and `useAsgardThemeContext()` for
   * theme tokens.
   */
  renderHeader?: (args: ChatHeaderRendererArgs) => ReactNode;

  /** Custom menu renderer. When provided, renders between chat body and footer. */
  renderMenu?: () => ReactNode;

  /**
   * When true, the built-in docked SubagentList / TaskList are not rendered, letting the consumer
   * render the run-chrome itself — anywhere it likes, and styled its own way — derived from the same
   * conversation with `deriveTasks` / `deriveSubagents`. Defaults to false, which docks them in a fixed
   * strip between the thread and the composer.
   */
  hideRunChrome?: boolean;

  /**
   * Extra action nodes rendered at the end of the footer input row, after the
   * send/mic button. Pure additive slot — built-in textarea / attachment
   * buttons / send / mic remain unchanged. Use it to add buttons such as
   * "open SQL editor modal", "switch input mode", etc.
   */
  footerEndActions?: ReactNode[];

  /**
   * Slot rendered in the footer between the run indicator and the composer pill —
   * i.e. **above** the input box, outside its border. Intended for per-message
   * control rows (model pickers, mention chips, mode switches) that belong with
   * the input but should not sit inside it.
   *
   * Additive: the built-in composer keeps working unchanged. Use
   * `useAsgardContext()` inside the renderer for runtime state.
   */
  renderComposerAbove?: () => ReactNode;

  /**
   * Slot rendered **inside** the composer pill, below the textarea row (the
   * placement modern chat UIs use for model / tool selectors). Additive, same
   * contract as `renderComposerAbove`.
   */
  renderComposerInline?: () => ReactNode;

  /**
   * Custom footer renderer. When provided, replaces the default `<ChatbotFooter />`
   * entirely. The built-in textarea, send / mic button, image upload, document
   * upload, IME composition guard, `footerEndActions`, `renderComposerAbove` and
   * `renderComposerInline` are **not** rendered — the renderer fully owns the
   * footer area.
   *
   * The container-level drag-and-drop overlay (`<DropZoneOverlay />`) still
   * appears when `enableUpload` or `enableDocumentUpload` is set, but the
   * default consumption path (textarea-side handling) is gone. If your custom
   * footer wants to react to dropped files, read them from
   * `useFileDropContext()`.
   *
   * Use `useAsgardContext()` inside the renderer to access:
   * - `sendMessage(params)` — submit a message (undefined in preview mode)
   * - `isConnecting` — disable send while the channel is busy
   * - `pendingInputValue` / `setPendingInputValue` — receive values pushed in
   *   via `ChatbotRef.setInputValue` or `renderMenu` selection, then clear them
   * - `inputPlaceholder`, `title`, `avatar`, `messages`, etc.
   *
   * Use `useAsgardThemeContext()` for theme tokens to stay visually consistent
   * with the rest of the chatbot.
   */
  renderFooter?: () => ReactNode;

  /** Custom renderer for tool call group. Return null to hide, or return custom JSX. */
  renderToolCallGroup?: AsgardTemplateContextValue['renderToolCallGroup'];

  /** Whether to open the conversation on mount when the channel does not exist yet. Defaults to true. When false, the channel is created without any SSE request, allowing history messages to be preserved via initMessages. An existing channel is always restored either way. */
  autoResetChannel?: boolean;

  /**
   * When true, the in-flight SSE run is kept alive when the chatbot unmounts
   * (e.g. the user navigates to another in-app page) instead of being aborted,
   * so that round can finish on the backend. The detached connection cleans
   * itself up once the run completes, or after a safety timeout if the run
   * never finishes. Defaults to false — other SDK consumers are unaffected.
   *
   * Note: this only covers in-app unmounts. A full page reload / tab close /
   * network loss still tears the connection down, since the page itself is gone.
   */
  keepConnectionOnUnmount?: boolean;

  /** Optional user identity hint. When provided, all requests will include the `X-ASGARD-USER-IDENTITY-HINT` header. */
  userIdentityHint?: string;
}

export interface ChatbotRef {
  serviceContext?: AsgardServiceContextValue;
  /** 字串 → 取代 textarea；`(current) => next` → 依當前草稿更新（例：`c => c ? c + "\n" + t : t` 換行接續）。 */
  setInputValue?: (value: string | ((current: string) => string)) => void;
}

export const Chatbot = forwardRef(function Chatbot(props: ChatbotProps, ref: ForwardedRef<ChatbotRef>): ReactNode {
  const {
    title,
    customActions,
    headerActions,
    theme,
    config,
    customChannelId,
    initMessages,
    channelTitle,
    onSseMessage,
    fullScreen = false,
    avatar,
    botTypingPlaceholder,
    inputPlaceholder,
    enableLoadConfigFromService = false,
    enableUpload,
    enableExport,
    enableDocumentUpload,
    allowedImageMimeTypes,
    allowedDocumentMimeTypes,
    maintainConnectionWhenClosed = false,
    asyncInitializers = {},
    loadingComponent,
    onReset,
    resetMode,
    showResetButton,
    onClose,
    locale,
    enableFeedback,
    onTemplateBtnClick,
    onErrorClick,
    errorMessageRenderer,
    messageActions,
    onMessageAction,
    renderMessageContent,
    className,
    style,
    defaultLinkTarget,
    authState = 'authenticated',
    onApiKeySubmit,
    onAuthError,
    onSseError,
    onToolCallConsentReply,
    onBeforeSendMessage,
    onMessageSent,
    onChannelReady,
    renderHeader,
    renderMenu,
    hideRunChrome,
    footerEndActions,
    renderComposerAbove,
    renderComposerInline,
    renderFooter,
    renderToolCallGroup,
    renderTitle,
    untitledLabel,
    channelTitleHidden,
    onSandboxOpenBrowser,
    onSandboxOpenFile,
    onSandboxOpenFileArrival,
    onSandboxOpenFolder,
    sandboxBrowserOpenTarget,
    disabledActionTooltip,
    saveDownloadedFile,
    fileExplorer = 'builtin',
    toolCallConsent = 'builtin',
    autoRevealOnOpenFileCard = true,
    fileExplorerBasePath,
    fileExplorerMaxUploadBytes,
    sandboxBrowser = 'off',
    autoRevealOnOpenBrowserCard = false,
    autoResetChannel,
    keepConnectionOnUnmount = false,
    userIdentityHint,
  } = props;

  const effectiveConfig = userIdentityHint ? { ...config, userIdentityHint } : config;

  // F-021 — the shared File Explorer controller (built-in aside + open-file card + a consumer-placed panel
  // all bind this one, so an open-file intent hits the panel regardless of placement).
  const fileExplorerController = useFileExplorerController();
  const builtinFileExplorer = fileExplorer === 'builtin';

  // TASK-008 — in a narrow shell an open panel covers the chat, so only the user may open one there.
  const { shellRef, narrow, isNarrow } = useNarrowShell();

  // open-file intent (F-021 AC9): expose it via the host callback and hand it to the built-in aside. A click
  // asked for the panel, so it always reveals; an arrival goes through `handleFileCardArrival` below.
  const handleSandboxOpenFile = useCallback(
    (sandboxName: string, absolutePath: string, reveal = true): void => {
      onSandboxOpenFile?.(sandboxName, absolutePath);

      if (builtinFileExplorer) fileExplorerController.requestFile(sandboxName, absolutePath, { reveal });
    },
    [onSandboxOpenFile, builtinFileExplorer, fileExplorerController],
  );

  // open-folder intent (F-034 AC2 / AC8): same shape as above, different destination — `requestFolder` stops
  // on the tree.
  const handleSandboxOpenFolder = useCallback(
    (sandboxName: string, absolutePath: string, reveal = true): void => {
      onSandboxOpenFolder?.(sandboxName, absolutePath);

      if (builtinFileExplorer) fileExplorerController.requestFolder(sandboxName, absolutePath, { reveal });
    },
    [onSandboxOpenFolder, builtinFileExplorer, fileExplorerController],
  );

  // An arriving card notifies rather than forces: no reveal while the user is mid-edit (F-021 AC10).
  // `autoRevealOnOpenFileCard` gates both kinds: the flag answers "may an arriving card pull the panel out",
  // which is one question, not two.
  const mayRevealFileExplorer = useCallback(
    (): boolean => autoRevealOnOpenFileCard && !fileExplorerController.isEditingDirty && !isNarrow(),
    [autoRevealOnOpenFileCard, fileExplorerController, isNarrow],
  );

  const handleFileCardArrival = useCallback(
    (sandboxName: string, absolutePath: string): void =>
      handleSandboxOpenFile(sandboxName, absolutePath, mayRevealFileExplorer()),
    [handleSandboxOpenFile, mayRevealFileExplorer],
  );

  // TASK-009 — separate from the bridge that drives the built-in panel: that one scans the conversation and cannot
  // tell a new card from one in the history.
  const handleMessageArrival = useCallback(
    (message: ConversationMessage): void =>
      openFileTargets(message).forEach(({ sandboxName, absolutePath }) =>
        onSandboxOpenFileArrival?.(sandboxName, absolutePath),
      ),
    [onSandboxOpenFileArrival],
  );

  const handleFolderCardArrival = useCallback(
    (sandboxName: string, absolutePath: string): void =>
      handleSandboxOpenFolder(sandboxName, absolutePath, mayRevealFileExplorer()),
    [handleSandboxOpenFolder, mayRevealFileExplorer],
  );

  // F-035 — the shared sandbox browser controller, same pattern as the File Explorer one above.
  const sandboxBrowserController = useSandboxBrowserController();
  const builtinSandboxBrowser = sandboxBrowser === 'builtin';

  // open-browser intent. The host callback always fires. The built-in panel additionally takes the request:
  // a click opens the aside, an arrival goes through `handleBrowserCardArrival` below.
  //
  // When neither the built-in panel nor a host callback is in play this handler is not wired at all, and
  // `dispatchUriAction` keeps its UC-034 fallback of fetching a one-time URL and opening a new tab — see
  // the `onSandboxOpenBrowser` passed to the template context below.
  const handleSandboxOpenBrowser = useCallback(
    (sandboxName: string, reveal = true): void => {
      onSandboxOpenBrowser?.(sandboxName);

      if (builtinSandboxBrowser) sandboxBrowserController.requestBrowser(sandboxName, { reveal });
    },
    [onSandboxOpenBrowser, builtinSandboxBrowser, sandboxBrowserController],
  );

  const handleBrowserCardArrival = useCallback(
    (sandboxName: string): void => handleSandboxOpenBrowser(sandboxName, autoRevealOnOpenBrowserCard && !isNarrow()),
    [handleSandboxOpenBrowser, autoRevealOnOpenBrowserCard, isNarrow],
  );

  const fileExplorerOpen = builtinFileExplorer && fileExplorerController.open;
  const sandboxBrowserOpen = builtinSandboxBrowser && sandboxBrowserController.open;

  const dragCounterRef = useRef(0);
  const fileDropRef = useRef<{
    setDroppedFiles: (files: File[]) => void;
    setIsDraggingOver: (value: boolean) => void;
  } | null>(null);

  const isDropEnabled = enableUpload || enableDocumentUpload;

  const handleDragEnter = useCallback(
    (e: React.DragEvent<HTMLDivElement>): void => {
      e.preventDefault();
      e.stopPropagation();
      if (!isDropEnabled || !e.dataTransfer.types.includes('Files')) return;

      dragCounterRef.current++;
      if (dragCounterRef.current === 1) {
        fileDropRef.current?.setIsDraggingOver(true);
      }
    },
    [isDropEnabled],
  );

  const handleDragOver = useCallback((e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>): void => {
    e.preventDefault();
    e.stopPropagation();

    dragCounterRef.current--;
    if (dragCounterRef.current === 0) {
      fileDropRef.current?.setIsDraggingOver(false);
    }
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>): void => {
      e.preventDefault();
      e.stopPropagation();
      dragCounterRef.current = 0;
      fileDropRef.current?.setIsDraggingOver(false);

      if (!isDropEnabled) return;

      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) {
        fileDropRef.current?.setDroppedFiles(files);
      }
    },
    [isDropEnabled],
  );

  // Render different content based on authState
  const renderContent = (): React.ReactElement => {
    // The auth / error branches below render outside any template provider (see the non-authenticated
    // return at the bottom of this component), so they resolve their copy from the prop directly rather
    // than from context. Mirrors the context's own default.
    const activeLocale: Locale = locale ?? 'en-US';

    switch (authState) {
      case 'loading':
        return (
          <div className={styles.chatbot__auth_state_container}>
            {loadingComponent || <div>{t(activeLocale, 'auth.loading')}</div>}
          </div>
        );

      case 'needApiKey':
        return (
          <div className={styles.chatbot__auth_state_container}>
            <ApiKeyInput
              title={title}
              onSubmit={onApiKeySubmit || ((): Promise<void> => Promise.resolve())}
              locale={activeLocale}
            />
          </div>
        );

      case 'invalidApiKey':
        return (
          <div className={styles.chatbot__auth_state_container}>
            <ApiKeyInput
              title={title}
              onSubmit={onApiKeySubmit || ((): Promise<void> => Promise.resolve())}
              locale={activeLocale}
              error={t(activeLocale, 'auth.invalidKey')}
            />
          </div>
        );

      case 'error':
        return (
          <div className={clsx(styles.chatbot__auth_state_container, styles.chatbot__error_state)}>
            <div className={styles.chatbot__error_state__content}>
              <div className={styles.chatbot__error_state__icon}>
                <span role="img" aria-label="warning">
                  ⚠️
                </span>
              </div>
              <div className={styles.chatbot__error_state__message}>{t(activeLocale, 'error.generic')}</div>
            </div>
          </div>
        );

      case 'subscriptionExpired':
        return (
          <div className={styles.chatbot__auth_state_container}>
            <ServiceErrorState avatar={avatar} message={t(activeLocale, 'error.serviceUnavailable')} />
          </div>
        );

      case 'botNotFound':
        return (
          <div className={styles.chatbot__auth_state_container}>
            <ServiceErrorState avatar={avatar} message={t(activeLocale, 'error.serviceNotFound')} />
          </div>
        );

      case 'authenticated':
      default:
        return (
          <>
            {/* The chat column's `1fr` row: the scrollable thread. The File Explorer is no longer in here —
                it is a sibling of the whole column (see ChatbotContainer below), so opening it narrows the
                header and composer too. The footer stays pinned regardless of thread height; the body
                scrolls internally (`flex:1; overflow`). */}
            <div className={styles.chatbot__main_row}>
              <div className={styles.chatbot__thread_area}>
                <ChatbotBody hideRunChrome={hideRunChrome} />
              </div>
            </div>
            {/* F-021 AC9 / F-034 AC8 — fire the open-file / open-folder intent on card arrival, not only on click. */}
            {builtinFileExplorer && (
              <FileExplorerArrivalBridge
                onFileIntent={handleFileCardArrival}
                onFolderIntent={handleFolderCardArrival}
              />
            )}
            {/* F-035 — same, for the open-browser card. Mounted only for the built-in panel: with
                `sandboxBrowser="off"` a card arriving is the host's business, and the click path already
                routes it (either to `onSandboxOpenBrowser` or to the UC-034 new-tab fallback). */}
            {builtinSandboxBrowser && <SandboxBrowserArrivalBridge onBrowserIntent={handleBrowserCardArrival} />}
            {renderMenu?.()}
            {/* BUILD-034 — the thread↔input seam, bound to the whole connection (F-003). It sits here, as a
                sibling of the footer slot, rather than inside `ChatbotFooter`, so that a consumer-supplied
                `renderFooter` keeps it: that prop replaces the footer component outright, and while the seam
                lived inside it the run indicator silently disappeared (heimdall-pm#200). The docked
                TaskList / SubagentList strip (F-010 / F-012) sits directly above this. */}
            <RunIndicatorSlot />
            {renderFooter ? (
              renderFooter()
            ) : (
              <ChatbotFooter
                footerEndActions={footerEndActions}
                renderComposerAbove={renderComposerAbove}
                renderComposerInline={renderComposerInline}
              />
            )}
            {toolCallConsent === 'builtin' && <ToolCallConsentGate />}
            {/* F-018 — sandbox cold-start HUD. position:absolute anchors it to ChatbotContainer
                (position:relative), independent of and able to coexist with RunningIndicator. */}
            <SandboxLaunchHud />
          </>
        );
    }
  };

  // Don't initialize SSE connection when explicitly needing API key or in error state
  if (
    authState !== 'needApiKey' &&
    authState !== 'error' &&
    authState !== 'invalidApiKey' &&
    authState !== 'subscriptionExpired' &&
    authState !== 'botNotFound'
  ) {
    return (
      <AsgardAppInitializationContextProvider
        enabled={enableLoadConfigFromService}
        config={effectiveConfig}
        asyncInitializers={asyncInitializers}
        loadingComponent={loadingComponent}
      >
        <AsgardThemeContextProvider theme={theme}>
          <AsgardServiceContextProvider
            parentRef={ref}
            avatar={avatar}
            title={title}
            config={effectiveConfig}
            customChannelId={customChannelId}
            initMessages={initMessages}
            channelTitle={channelTitle}
            onSseMessage={onSseMessage}
            onAuthError={onAuthError}
            onSseError={onSseError}
            onMessageArrival={handleMessageArrival}
            onToolCallConsentReply={onToolCallConsentReply}
            onBeforeSendMessage={onBeforeSendMessage}
            onMessageSent={onMessageSent}
            onChannelReady={onChannelReady}
            botTypingPlaceholder={botTypingPlaceholder}
            inputPlaceholder={inputPlaceholder}
            enableUpload={enableUpload}
            enableExport={enableExport}
            enableDocumentUpload={enableDocumentUpload}
            allowedImageMimeTypes={allowedImageMimeTypes}
            allowedDocumentMimeTypes={allowedDocumentMimeTypes}
            autoResetChannel={autoResetChannel}
            resetMode={resetMode}
            keepConnectionOnUnmount={keepConnectionOnUnmount}
          >
            {/* The template context wraps the whole container, not just the chat column. The File Explorer
                aside and the drop-zone overlay are siblings of that column (F-021 AC6), so a provider scoped
                to the column leaves them reading the context default — which is exactly how the panel came
                to render `en-US` under a `zh-TW` consumer (#387). Keep this above `ChatbotContainer` so
                anything added as a sibling of the column inherits `locale` by construction.
                Note this is the authenticated path only; the non-authenticated states return their own tree
                below, with no service or template provider. Strings there read `locale` from lexical scope
                rather than this context. */}
            <AsgardTemplateContextProvider
              locale={locale}
              enableFeedback={enableFeedback}
              onErrorClick={onErrorClick}
              errorMessageRenderer={errorMessageRenderer}
              onTemplateBtnClick={onTemplateBtnClick}
              defaultLinkTarget={defaultLinkTarget}
              messageActions={messageActions}
              onMessageAction={onMessageAction}
              renderMessageContent={renderMessageContent}
              renderToolCallGroup={renderToolCallGroup}
              renderTitle={renderTitle}
              untitledLabel={untitledLabel}
              channelTitleHidden={channelTitleHidden}
              // Routed through the handler, not the raw prop, so a *click* on the card reaches the built-in
              // panel. Left undefined when neither the built-in panel nor a host
              // callback wants it — that is what preserves the UC-034 new-tab fallback in `dispatchUriAction`.
              onSandboxOpenBrowser={
                builtinSandboxBrowser || onSandboxOpenBrowser ? handleSandboxOpenBrowser : undefined
              }
              onSandboxOpenFile={handleSandboxOpenFile}
              onSandboxOpenFolder={handleSandboxOpenFolder}
              sandboxBrowserOpenTarget={sandboxBrowserOpenTarget}
              disabledActionTooltip={disabledActionTooltip}
            >
              <SandboxDownloadProvider saveDownloadedFile={saveDownloadedFile}>
                <FileDropContextProvider>
                  <FileDropRefConnector fileDropRef={fileDropRef} />
                  <ChatbotContainer
                    fullScreen={fullScreen}
                    shellRef={shellRef}
                    className={className}
                    style={style}
                    onDragEnter={handleDragEnter}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                  >
                    {/* The chat column owns the whole vertical stack; the File Explorer aside is its sibling,
                    so opening the aside narrows header and composer along with the thread (F-021 AC6).
                    In a narrow shell the aside covers the column instead (TASK-008). Only classes change
                    between the two, never elements: a remount would drop the open file and the stream. */}
                    <div
                      className={clsx(
                        styles.chatbot__chat_column,
                        narrow && (fileExplorerOpen || sandboxBrowserOpen) && styles['chatbot--covered'],
                      )}
                    >
                      {/* The host mounts unconditionally: it is what assembles `actions`, and a custom
                      renderer needs those as much as the stock bar does (UC-043 L3 hands the bar over
                      *with* its actions). Branching around the host is what made the built-in File
                      Explorer toggle unreachable for `renderHeader` consumers — issue #432. */}
                      <ChatHeaderHost
                        title={title}
                        onReset={onReset}
                        resetMode={resetMode}
                        showResetButton={showResetButton}
                        onClose={onClose}
                        customActions={customActions}
                        headerActions={headerActions}
                        maintainConnectionWhenClosed={maintainConnectionWhenClosed}
                        locale={locale}
                        untitledLabel={untitledLabel}
                        channelTitleHidden={channelTitleHidden}
                        renderTitle={renderTitle}
                        renderHeader={renderHeader}
                        fileExplorerController={fileExplorerController}
                        builtinFileExplorer={builtinFileExplorer}
                        sandboxBrowserController={sandboxBrowserController}
                        builtinSandboxBrowser={builtinSandboxBrowser}
                      />
                      {renderContent()}
                    </div>
                    {fileExplorerOpen && (
                      <aside
                        className={clsx(
                          styles.chatbot__file_explorer_aside,
                          narrow && styles['chatbot__aside--cover'],
                          narrow && sandboxBrowserOpen && styles['chatbot--covered'],
                        )}
                      >
                        <ChatbotFileExplorerAside
                          controller={fileExplorerController}
                          basePath={fileExplorerBasePath}
                          maxUploadBytes={fileExplorerMaxUploadBytes}
                        />
                      </aside>
                    )}
                    {/* F-035 — a sibling of the chat column, like the File Explorer aside, so opening it
                      narrows the header and composer too rather than overlaying them. Wider than that
                      aside because the picture is 16:9 and a narrow one is mostly letterbox. */}
                    {sandboxBrowserOpen && (
                      <aside
                        className={clsx(
                          styles.chatbot__sandbox_browser_aside,
                          narrow && styles['chatbot__aside--cover'],
                        )}
                      >
                        <ChatbotSandboxBrowserAside controller={sandboxBrowserController} />
                      </aside>
                    )}
                    <DropZoneOverlay />
                  </ChatbotContainer>
                </FileDropContextProvider>
              </SandboxDownloadProvider>
            </AsgardTemplateContextProvider>
          </AsgardServiceContextProvider>
        </AsgardThemeContextProvider>
      </AsgardAppInitializationContextProvider>
    );
  }

  // For non-authenticated states, don't use AsgardServiceContextProvider to avoid SSE connection
  return (
    <AsgardThemeContextProvider theme={theme}>
      <ChatbotContainer fullScreen={fullScreen} className={className} style={style}>
        {/* No File Explorer on this path, but the column still owns the vertical stack — the shell itself
            is a horizontal flex container now. */}
        <div className={styles.chatbot__chat_column}>
          <ChatHeaderHost
            title={title}
            onReset={onReset}
            resetMode={resetMode}
            showResetButton={showResetButton}
            onClose={onClose}
            customActions={customActions}
            headerActions={headerActions}
            maintainConnectionWhenClosed={maintainConnectionWhenClosed}
            locale={locale}
            untitledLabel={untitledLabel}
            channelTitleHidden={channelTitleHidden}
            renderTitle={renderTitle}
            renderHeader={renderHeader}
            fileExplorerController={fileExplorerController}
            builtinFileExplorer={false}
            sandboxBrowserController={sandboxBrowserController}
            // Unauthenticated: there is no channel, so there is no sandbox to show a browser for.
            builtinSandboxBrowser={false}
          />
          {renderContent()}
        </div>
      </ChatbotContainer>
    </AsgardThemeContextProvider>
  );
});

/** Connects FileDropContext to the parent's ref so drag handlers can access context setters */
function FileDropRefConnector({
  fileDropRef,
}: {
  fileDropRef: MutableRefObject<{
    setDroppedFiles: (files: File[]) => void;
    setIsDraggingOver: (value: boolean) => void;
  } | null>;
}): ReactNode {
  const { setDroppedFiles, setIsDraggingOver } = useFileDropContext();

  useEffect(() => {
    fileDropRef.current = { setDroppedFiles, setIsDraggingOver };

    return (): void => {
      fileDropRef.current = null;
    };
  }, [fileDropRef, setDroppedFiles, setIsDraggingOver]);

  return null;
}
