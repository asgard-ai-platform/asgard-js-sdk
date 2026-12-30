import { ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { useAsgardTemplateContext } from '../../context/asgard-template-context';
import { t } from '../../i18n';
import { StreamdownClient } from '../templates/text-template/streamdown-client';
import { MarkdownFrontmatter, splitFrontmatter } from '../markdown-frontmatter/frontmatter';
import { ArrowLeftIcon, CodeIcon, DownloadIcon, EyeIcon, CircleAlertIcon, RefreshIcon } from './icons';
import { Spinner } from '../spinner';
import { CodeEditor } from './code-editor';
import { FsEntry, FsReadFile, FsSaveFile, FsWatchFile } from './types';
import { useFileDraft } from './use-file-draft';
import panelStyles from './file-explorer-panel.module.scss';
import styles from './file-view.module.scss';

type FileKind = 'markdown' | 'image' | 'text';

const IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg']);

export interface FileViewProps {
  sandboxName: string;
  /** The opened file (`isDir: false`). */
  file: FsEntry;
  /** Read content (≈ `GET fs/file`; images resolve to a data/object URL). Absent → treated as empty. */
  readFile?: FsReadFile;
  /** Save content (≈ `PUT fs/file`); debounced by this component. Absent → preview only, no edit toggle. */
  onSaveFile?: FsSaveFile;
  /** Watch this file (≈ `fs/watch` SSE) so an agent-side write reloads the view (AC3). */
  watchFile?: FsWatchFile;
  /** Report editing / unsaved-changes state so the host can guard mid-edit panel yanks (F-021 AC10). */
  onDirtyChange?: (dirty: boolean) => void;
  /**
   * Report whether unsaved text waits for the user to choose between it and an agent write, from the moment the
   * write is noticed (BUG-010). Reports false on unmount.
   */
  onConflictChange?: (open: boolean) => void;
  /**
   * Download the open file (≈ `GET fs/file`, saved under its own name). Absent → no download button at all, so a
   * consumer mounting this view on its own opts in rather than inheriting a dead control.
   */
  onDownload?: () => void;
  /** Keep the download button visible but inert — the explorer passes `!providers.download`. */
  downloadDisabled?: boolean;
  /** Back to the file tree. */
  onBack: () => void;
}

function extOf(name: string): string {
  const i = name.lastIndexOf('.');

  return i > 0 ? name.slice(i + 1).toLowerCase() : '';
}

function kindOf(ext: string): FileKind {
  if (ext === 'md' || ext === 'markdown') return 'markdown';

  if (IMAGE_EXTS.has(ext)) return 'image';

  return 'text';
}

/**
 * Single-panel two-mode file view (F-021 AC3). Text and code run through CodeMirror 6 with the grammar
 * picked by extension — read-only in preview, editable in edit, so both modes share one highlighted
 * rendering. `.md` previews as rendered markdown and edits as source; images preview only. Save debounces
 * to `onSaveFile` (≈ `PUT fs/file`); `fs/watch` reloads on an agent-side write and a manual refresh stays
 * available alongside it. An agent-side write during an unsaved edit is asked about rather than reloaded or
 * overwritten (UC-037 Main Flow 4). Reports dirty state (AC10).
 */
export function FileView(props: FileViewProps): ReactNode {
  const { locale = 'en-US' } = useAsgardTemplateContext();
  const {
    sandboxName,
    file,
    readFile,
    onSaveFile,
    watchFile,
    onDirtyChange,
    onConflictChange,
    onDownload,
    downloadDisabled,
    onBack,
  } = props;
  const ext = extOf(file.name);
  const kind = kindOf(ext);
  // Editing needs somewhere to save to. Without `onSaveFile` the debounced save below would clear the dirty
  // mark having saved nothing, so the view would present lost edits as saved (issue #476).
  const canToggle = kind !== 'image' && !!onSaveFile;

  const [chosenMode, setMode] = useState<'preview' | 'edit'>('preview');
  // A host can take `onSaveFile` away while the file is already open in source mode.
  const mode = canToggle ? chosenMode : 'preview';
  const { content, error, dirty, conflict, held, edit, reload, keepMine } = useFileDraft({
    sourceId: sandboxName,
    path: file.path,
    readFile,
    saveFile: onSaveFile,
    watchFile,
  });
  const rootRef = useRef<HTMLDivElement>(null);
  const asking = conflict !== 'none';

  // Answering removes the button that has focus, which would drop keyboard users back to the page.
  useEffect(() => {
    if (!asking) return;

    const root = rootRef.current;

    return (): void => {
      if (document.activeElement === document.body) root?.focus({ preventScroll: true });
    };
  }, [asking]);

  // Surface dirty state to the host (AC10) and clean it up on unmount.
  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    return (): void => onDirtyChange?.(false);
  }, [onDirtyChange]);

  useEffect(() => {
    onConflictChange?.(held);

    return (): void => onConflictChange?.(false);
  }, [held, onConflictChange]);

  const body = useMemo((): ReactNode => {
    if (content === null && !error) {
      return (
        <div className={styles.status}>
          <Spinner size={14} /> {t(locale, 'fileExplorer.loading')}
        </div>
      );
    }

    if (error) {
      return (
        <div className={`${styles.status} ${styles.error}`}>
          <CircleAlertIcon size={14} /> {t(locale, 'fileExplorer.loadError', { error })}
        </div>
      );
    }

    if (kind === 'image') {
      return (
        <div className={styles.imageWrap}>
          <img src={content ?? ''} alt={file.name} className={styles.image} />
        </div>
      );
    }

    if (kind === 'markdown' && mode === 'preview') {
      const { frontmatter, body } = splitFrontmatter(content ?? '');

      return (
        <div className={styles.markdown}>
          <MarkdownFrontmatter text={frontmatter} body={body} />
          <StreamdownClient>{body}</StreamdownClient>
        </div>
      );
    }

    return <CodeEditor ext={ext} value={content ?? ''} editable={mode === 'edit'} onChange={edit} />;
  }, [content, error, kind, mode, file.name, ext, locale, edit]);

  return (
    <div ref={rootRef} tabIndex={-1} className={styles.root}>
      <div className={styles.header}>
        <button type="button" onClick={onBack} className={styles.back} title={t(locale, 'fileExplorer.backToTree')}>
          <ArrowLeftIcon size={15} />
          <span className={styles.name}>{file.name}</span>
        </button>
        {dirty && <span className={styles.dirty}>●</span>}
        <div className={styles.actions}>
          <button
            type="button"
            onClick={reload}
            aria-label={t(locale, 'fileExplorer.reloadFile')}
            title={t(locale, 'fileExplorer.reload')}
            className={styles.actionBtn}
          >
            <RefreshIcon size={15} />
          </button>
          {canToggle && (
            <button
              type="button"
              onClick={() => setMode(m => (m === 'preview' ? 'edit' : 'preview'))}
              aria-label={t(locale, mode === 'preview' ? 'fileExplorer.switchToEdit' : 'fileExplorer.switchToPreview')}
              title={t(locale, mode === 'preview' ? 'fileExplorer.edit' : 'fileExplorer.preview')}
              className={styles.actionBtn}
            >
              {mode === 'preview' ? <CodeIcon size={15} /> : <EyeIcon size={15} />}
            </button>
          )}
          {/* After the preview/source toggle, and outside `canToggle` — an image has no toggle but is still
              downloadable. */}
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              disabled={downloadDisabled}
              aria-label={t(locale, 'fileExplorer.download')}
              title={t(locale, 'fileExplorer.download')}
              className={styles.actionBtn}
            >
              <DownloadIcon size={15} />
            </button>
          )}
        </div>
      </div>
      {asking && (
        <div className={panelStyles.notice} role="alert">
          <CircleAlertIcon size={14} className={panelStyles.noticeIcon} />
          <div className={panelStyles.noticeText}>
            {t(locale, 'fileExplorer.conflict')}
            <div className={panelStyles.noticeActions}>
              <button type="button" className={panelStyles.noticeAction} onClick={reload}>
                {t(locale, 'fileExplorer.conflictReload')}
              </button>
              <button type="button" className={panelStyles.noticeAction} onClick={keepMine}>
                {t(locale, 'fileExplorer.conflictKeepMine')}
              </button>
              {conflict === 'save-failed' && (
                <span className={panelStyles.noticeError}>{t(locale, 'fileExplorer.conflictSaveFailed')}</span>
              )}
            </div>
          </div>
        </div>
      )}
      <div className={styles.body}>{body}</div>
    </div>
  );
}

export default FileView;
