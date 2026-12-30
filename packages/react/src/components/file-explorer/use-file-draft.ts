import { useCallback, useEffect, useRef, useState } from 'react';
import { FsReadFile, FsSaveFile, FsWatchFile } from './types';

const AUTOSAVE_DELAY_MS = 400;

/**
 * Whether the user has to choose between their unsaved text and a write they did not make.
 * `save-failed` is the same question after "keep mine" could not be saved.
 */
export type FileConflict = 'none' | 'open' | 'save-failed';

/** One loading of one file. A new one starts on every (re)load, so late answers cannot touch its successor. */
interface Draft {
  sourceId: string;
  path: string;
  /** What the editor holds. */
  text: string;
  /** The server content this view knows to be its own: last loaded or last saved. `null` until loaded. */
  known: string | null;
  dirty: boolean;
  /** Bumped per edit, so a finished save can tell whether it covered the latest text. */
  revision: number;
  /** While true nothing is saved: a change is being compared, or the user has yet to choose. */
  held: boolean;
  conflict: boolean;
  /** Identifies the latest comparison; an older one that answers late is ignored. */
  check: number;
  timer: ReturnType<typeof setTimeout> | null;
  saving: Set<Promise<void>>;
  save?: FsSaveFile;
  /** The text was given up (manual reload): never save it again. */
  discarded: boolean;
}

interface FileDraftOptions {
  sourceId: string;
  path: string;
  readFile?: FsReadFile;
  saveFile?: FsSaveFile;
  watchFile?: FsWatchFile;
}

export interface FileDraft {
  /** `null` while loading. */
  content: string | null;
  error: string | null;
  dirty: boolean;
  conflict: FileConflict;
  /** Unsaved text is waiting: for a comparison to finish, or for the user to choose. Leaving now can lose it. */
  held: boolean;
  edit: (text: string) => void;
  /** Re-read from the source and give up any unsaved text. Also the "load the agent's version" answer. */
  reload: () => void;
  keepMine: () => void;
}

function cancelTimer(draft: Draft): void {
  if (draft.timer) clearTimeout(draft.timer);

  draft.timer = null;
}

function discard(draft: Draft): void {
  cancelTimer(draft);
  draft.discarded = true;
}

/**
 * The open file's text and its way back to the source: load, debounced autosave, and reload on an outside
 * write (F-021 AC3).
 *
 * `watchFile` only says "it changed" — not who did it, and this view's own saves are reported too. So with
 * unsaved text a notification is settled by reading the file again and comparing it with what this view last
 * loaded or saved. Anything else is somebody else's write, and overwriting it takes the user's word
 * (UC-037 Main Flow 4). Saving is held from the notification on, not from the answer: the autosave would
 * otherwise fire in between.
 */
export function useFileDraft({ sourceId, path, readFile, saveFile, watchFile }: FileDraftOptions): FileDraft {
  const [content, setContent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [conflict, setConflict] = useState<FileConflict>('none');
  const [held, setHeld] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const draftRef = useRef<Draft | null>(null);

  // Leaving the viewer is like opening another file: this draft is no longer the open one, and the cleanup of the
  // load effect saves what is pending.
  useEffect(() => {
    return (): void => {
      draftRef.current = null;
    };
  }, []);

  const hold = useCallback((draft: Draft, value: boolean): void => {
    draft.held = value;

    if (draftRef.current === draft) setHeld(value);
  }, []);

  const save = useCallback(async (draft: Draft): Promise<void> => {
    cancelTimer(draft);

    if (draft.discarded || !draft.save) return;

    const { text, revision } = draft;
    const request = Promise.resolve(draft.save(draft.sourceId, draft.path, text));
    draft.saving.add(request);

    try {
      await request;
    } finally {
      draft.saving.delete(request);
    }

    draft.known = text;

    if (draft.revision !== revision) return;

    draft.dirty = false;

    if (draftRef.current === draft) setDirty(false);
  }, []);

  const scheduleSave = useCallback(
    (draft: Draft): void => {
      cancelTimer(draft);

      if (draft.held) return;

      draft.timer = setTimeout(() => void save(draft), AUTOSAVE_DELAY_MS);
    },
    [save],
  );

  /** The file changed on the source: reload, carry on, or ask. */
  const compare = useCallback(
    async (draft: Draft, read: FsReadFile): Promise<void> => {
      // The user is already being asked; whichever answer they give reads the file again.
      if (draft.conflict) return;

      const check = ++draft.check;
      hold(draft, true);
      cancelTimer(draft);
      // A save in flight may be half written, and its text is not `known` yet.
      await Promise.allSettled(draft.saving);

      const onSource = await Promise.resolve(read(draft.sourceId, draft.path)).catch(() => null);

      if (draft.discarded || draft.check !== check) return;

      const isOpen = draftRef.current === draft;

      if (!draft.dirty) {
        hold(draft, false);

        if (onSource === null) return;

        draft.known = onSource;
        draft.text = onSource;

        if (isOpen) setContent(onSource);

        return;
      }

      if (onSource !== null && onSource === draft.known) {
        hold(draft, false);

        if (isOpen) scheduleSave(draft);
        else void save(draft);

        return;
      }

      // Another file is open by now, so there is nobody to ask; the write that is on the source stays.
      if (!isOpen) return;

      draft.conflict = true;
      setConflict('open');
    },
    [save, scheduleSave, hold],
  );

  useEffect(() => {
    const draft: Draft = {
      sourceId,
      path,
      text: '',
      known: null,
      dirty: false,
      revision: 0,
      held: false,
      conflict: false,
      check: 0,
      timer: null,
      saving: new Set(),
      discarded: false,
    };
    draftRef.current = draft;
    setContent(null);
    setError(null);
    setDirty(false);
    setConflict('none');
    setHeld(false);

    Promise.resolve(readFile ? readFile(sourceId, path) : '')
      .then(text => {
        if (draftRef.current !== draft) return;

        draft.known = text;
        draft.text = text;
        setContent(text);
      })
      .catch(e => {
        if (draftRef.current === draft) setError(e instanceof Error ? e.message : String(e));
      });

    return (): void => {
      // Opening another file, or leaving the viewer, must not lose the last keystrokes of this one.
      if (draft.timer) void save(draft);
    };
  }, [sourceId, path, readFile, reloadKey, save]);

  useEffect(() => {
    if (!watchFile || !readFile) return;

    return watchFile(sourceId, path, () => {
      if (draftRef.current) void compare(draftRef.current, readFile);
    });
  }, [watchFile, readFile, sourceId, path, compare]);

  const edit = useCallback(
    (text: string): void => {
      const draft = draftRef.current;
      if (!draft) return;

      draft.text = text;
      draft.revision += 1;
      draft.dirty = true;
      draft.save = saveFile;
      setContent(text);
      setDirty(true);
      scheduleSave(draft);
    },
    [saveFile, scheduleSave],
  );

  const reload = useCallback((): void => {
    if (draftRef.current) discard(draftRef.current);

    setReloadKey(key => key + 1);
  }, []);

  const keepMine = useCallback((): void => {
    const draft = draftRef.current;
    if (!draft || !readFile) return;

    save(draft).then(
      () => {
        draft.conflict = false;

        if (draftRef.current === draft) setConflict('none');

        // Notifications were ignored while the question was open. This lifts the hold too.
        void compare(draft, readFile);
      },
      () => {
        if (draftRef.current === draft) setConflict('save-failed');
      },
    );
  }, [readFile, save, compare]);

  return { content, error, dirty, conflict, held: held && dirty, edit, reload, keepMine };
}
