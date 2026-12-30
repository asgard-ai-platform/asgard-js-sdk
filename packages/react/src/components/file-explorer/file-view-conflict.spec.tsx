// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useFileExplorerController } from '../../hooks/use-file-explorer-controller';
import { t } from '../../i18n';
import { FileView } from './file-view';
import { FsEntry } from './types';

/**
 * BUG-010 / UC-037 Main Flow 4 — an agent write that lands while the user has unsaved edits must be asked
 * about, never overwritten by the autosave. The editor is a textarea here: what is under test is when the
 * view saves, reloads and asks, not CodeMirror.
 */
vi.mock('./code-editor', () => ({
  CodeEditor: ({
    value,
    editable,
    onChange,
  }: {
    value: string;
    editable: boolean;
    onChange: (value: string) => void;
  }): ReactElement => (
    <textarea data-testid="editor" value={value} readOnly={!editable} onChange={e => onChange(e.target.value)} />
  ),
}));

const AUTOSAVE_MS = 400;
const LABEL = {
  toEdit: t('en-US', 'fileExplorer.switchToEdit'),
  toPreview: t('en-US', 'fileExplorer.switchToPreview'),
  refresh: t('en-US', 'fileExplorer.reloadFile'),
  loadTheirs: t('en-US', 'fileExplorer.conflictReload'),
  keepMine: t('en-US', 'fileExplorer.conflictKeepMine'),
  saveFailed: t('en-US', 'fileExplorer.conflictSaveFailed'),
};

function fileEntry(path: string): FsEntry {
  return { name: path.slice(1), path, isDir: false, sizeBytes: 1, mtimeUnix: 0, mode: 420 };
}

/** A promise the test settles by hand, to hold a read or a save in flight. */
function gate(): { wait: Promise<void>; open: () => void } {
  let open = (): void => undefined;
  const wait = new Promise<void>(resolve => {
    open = resolve;
  });

  return { wait, open };
}

class FakeServer {
  files: Record<string, string> = { '/a.txt': 'base', '/b.txt': 'other' };
  saves: string[] = [];
  readGate: Promise<void> | null = null;
  saveGate: Promise<void> | null = null;
  failRead = false;
  failSave = false;
  private watchers = new Map<string, () => void>();

  readFile = async (_source: string, path: string): Promise<string> => {
    await this.readGate;

    if (this.failRead) throw new Error('read failed');

    return this.files[path];
  };

  /** Like the real server: the write lands, watchers hear about it, and only then does the request answer. */
  saveFile = async (_source: string, path: string, content: string): Promise<void> => {
    this.saves.push(content);
    // The notification travels over the network, so it never arrives inside the save call itself.
    await Promise.resolve();

    if (this.failSave) throw new Error('save failed');

    this.files[path] = content;
    this.notify(path);
    await this.saveGate;
  };

  watchFile = (_source: string, path: string, onChange: () => void): (() => void) => {
    this.watchers.set(path, onChange);

    return () => this.watchers.delete(path);
  };

  notify(path = '/a.txt'): void {
    this.watchers.get(path)?.();
  }

  agentWrites(content: string): void {
    this.files['/a.txt'] = content;
    this.notify();
  }
}

let server: FakeServer;
let onDirtyChange: ReturnType<typeof vi.fn>;
let onConflictChange: ReturnType<typeof vi.fn>;

async function advance(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

function view(path = '/a.txt'): ReactElement {
  return (
    <FileView
      sandboxName="sbx"
      file={fileEntry(path)}
      readFile={server.readFile}
      onSaveFile={server.saveFile}
      watchFile={server.watchFile}
      onDirtyChange={onDirtyChange}
      onConflictChange={onConflictChange}
      onBack={() => undefined}
    />
  );
}

async function openForEditing(): Promise<ReturnType<typeof render>> {
  const rendered = render(view());
  await advance(0);
  fireEvent.click(screen.getByLabelText(LABEL.toEdit));

  return rendered;
}

function type(text: string): void {
  fireEvent.change(screen.getByTestId('editor'), { target: { value: text } });
}

function editorText(): string {
  return (screen.getByTestId('editor') as HTMLTextAreaElement).value;
}

function isDirty(): boolean {
  return screen.queryByText('●') !== null;
}

function notice(): HTMLElement | null {
  return screen.queryByRole('alert');
}

async function openConflict(): Promise<ReturnType<typeof render>> {
  const rendered = await openForEditing();
  type('mine');
  await act(async () => server.agentWrites('agent'));
  await advance(0);
  expect(notice()).not.toBeNull();

  return rendered;
}

beforeEach(() => {
  vi.useFakeTimers();
  server = new FakeServer();
  onDirtyChange = vi.fn();
  onConflictChange = vi.fn();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('an agent write during an unsaved edit', () => {
  it('asks, with both choices, in edit and in preview mode (R1)', async () => {
    await openConflict();

    expect(screen.getByText(LABEL.loadTheirs)).toBeTruthy();
    expect(screen.getByText(LABEL.keepMine)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(LABEL.toPreview));
    expect(notice()).not.toBeNull();
  });

  it('saves nothing until the user chooses, also while typing goes on (R2)', async () => {
    await openConflict();
    await advance(AUTOSAVE_MS * 2);
    type('mine and more');
    await advance(AUTOSAVE_MS * 2);

    expect(server.saves).toEqual([]);
    expect(server.files['/a.txt']).toBe('agent');
    expect(editorText()).toBe('mine and more');
    expect(isDirty()).toBe(true);
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
  });

  it('holds the autosave from the notification on, before the comparison read answers (R2)', async () => {
    await openForEditing();
    type('mine');
    const read = gate();
    server.readGate = read.wait;
    await act(async () => server.agentWrites('agent'));
    await advance(AUTOSAVE_MS * 2);

    expect(server.saves).toEqual([]);

    read.open();
    await advance(0);
    expect(notice()).not.toBeNull();
  });

  it('loads the agent version and never saves the discarded text (R3)', async () => {
    await openConflict();
    fireEvent.click(screen.getByText(LABEL.loadTheirs));
    await advance(AUTOSAVE_MS * 2);

    expect(editorText()).toBe('agent');
    expect(isDirty()).toBe(false);
    expect(notice()).toBeNull();
    expect(server.saves).toEqual([]);
  });

  it('saves the current text and resumes autosave (R4)', async () => {
    await openConflict();
    type('mine, later');
    fireEvent.click(screen.getByText(LABEL.keepMine));
    await advance(0);

    expect(server.saves).toEqual(['mine, later']);
    expect(notice()).toBeNull();
    expect(isDirty()).toBe(false);

    type('mine, even later');
    await advance(AUTOSAVE_MS);
    expect(server.saves).toEqual(['mine, later', 'mine, even later']);
  });

  it('keeps asking when that save fails, and says so (R4)', async () => {
    await openConflict();
    server.failSave = true;
    fireEvent.click(screen.getByText(LABEL.keepMine));
    await advance(0);

    expect(notice()?.textContent).toContain(LABEL.saveFailed);
    expect(isDirty()).toBe(true);

    server.failSave = false;
    fireEvent.click(screen.getByText(LABEL.keepMine));
    await advance(0);
    expect(notice()).toBeNull();
    expect(server.files['/a.txt']).toBe('mine');
  });

  it('notices an agent write that lands while "keep mine" is still saving (R4)', async () => {
    await openConflict();
    const save = gate();
    server.saveGate = save.wait;
    fireEvent.click(screen.getByText(LABEL.keepMine));
    await advance(0);
    await act(async () => server.agentWrites('agent again'));
    save.open();
    await advance(0);

    expect(editorText()).toBe('agent again');
    expect(isDirty()).toBe(false);
  });

  it('asks when the comparison read fails (R9)', async () => {
    await openForEditing();
    type('mine');
    server.failRead = true;
    await act(async () => server.agentWrites('agent'));
    await advance(AUTOSAVE_MS * 2);

    expect(notice()).not.toBeNull();
    expect(server.saves).toEqual([]);
  });

  it('keeps keyboard focus in the viewer once the question is answered', async () => {
    const { container } = await openConflict();
    const button = screen.getByText(LABEL.keepMine);
    button.focus();
    fireEvent.click(button);
    await advance(0);

    expect(notice()).toBeNull();
    expect(document.activeElement).toBe(container.firstElementChild);
  });

  it('does not carry the question over to another file', async () => {
    const { rerender } = await openConflict();
    rerender(view('/b.txt'));
    await advance(AUTOSAVE_MS * 2);

    expect(notice()).toBeNull();
    expect(editorText()).toBe('other');
    expect(server.files['/a.txt']).toBe('agent');
  });
});

describe('writes that are not a conflict', () => {
  it('stays quiet about its own save while the user keeps typing (R5)', async () => {
    await openForEditing();
    type('one');
    await advance(AUTOSAVE_MS);
    type('one two');
    server.notify();
    await advance(0);

    expect(notice()).toBeNull();
    expect(editorText()).toBe('one two');

    await advance(AUTOSAVE_MS);
    expect(server.saves).toEqual(['one', 'one two']);
  });

  it('waits for its own save to finish before comparing (R5)', async () => {
    await openForEditing();
    const save = gate();
    server.saveGate = save.wait;
    type('one');
    await advance(AUTOSAVE_MS);
    type('one two');
    // A server that truncates before writing reports the file while it is still empty.
    server.files['/a.txt'] = '';
    server.notify();
    await advance(0);
    server.files['/a.txt'] = 'one';
    save.open();
    await advance(0);

    expect(notice()).toBeNull();
    expect(editorText()).toBe('one two');
  });

  it('reloads silently when nothing is unsaved (R10)', async () => {
    await openForEditing();
    await act(async () => server.agentWrites('agent'));
    await advance(0);

    expect(editorText()).toBe('agent');
    expect(notice()).toBeNull();
  });

  it('still saves a pending edit when another file is opened', async () => {
    const { rerender } = await openForEditing();
    type('mine');
    rerender(view('/b.txt'));
    await advance(AUTOSAVE_MS);

    expect(server.files['/a.txt']).toBe('mine');
    expect(editorText()).toBe('other');
    expect(isDirty()).toBe(false);
  });
});

describe('the unsaved mark follows the text, not the last save', () => {
  it('keeps text typed while a save was in flight (R6)', async () => {
    await openForEditing();
    const save = gate();
    server.saveGate = save.wait;
    type('one');
    await advance(AUTOSAVE_MS);
    type('one two');
    save.open();
    await advance(0);

    expect(isDirty()).toBe(true);
    server.notify();
    await advance(0);
    expect(editorText()).toBe('one two');
  });

  it('asks instead of replacing text typed while a reload was in flight (R7)', async () => {
    await openForEditing();
    const read = gate();
    server.readGate = read.wait;
    await act(async () => server.agentWrites('agent'));
    type('mine');
    read.open();
    await advance(AUTOSAVE_MS * 2);

    expect(editorText()).toBe('mine');
    expect(notice()).not.toBeNull();
    expect(server.saves).toEqual([]);
  });

  it('drops the pending autosave on a manual reload (R8)', async () => {
    await openForEditing();
    type('mine');
    fireEvent.click(screen.getByLabelText(LABEL.refresh));
    await advance(AUTOSAVE_MS * 2);

    expect(server.saves).toEqual([]);
    expect(editorText()).toBe('base');
  });

  it('closes the notice on a manual reload (R8)', async () => {
    await openConflict();
    fireEvent.click(screen.getByLabelText(LABEL.refresh));
    await advance(0);

    expect(notice()).toBeNull();
    expect(editorText()).toBe('agent');
  });
});

describe('leaving the viewer', () => {
  it('saves what was typed just before (R13)', async () => {
    const { unmount } = await openForEditing();
    type('mine');
    unmount();
    await advance(AUTOSAVE_MS);

    expect(server.saves).toEqual(['mine']);
  });

  it('saves it too while its own previous save is still being compared (R13)', async () => {
    const { unmount } = await openForEditing();
    type('one');
    await advance(AUTOSAVE_MS);
    const read = gate();
    server.readGate = read.wait;
    server.notify();
    await advance(0);
    type('one two');
    unmount();
    read.open();
    await advance(AUTOSAVE_MS);

    expect(server.files['/a.txt']).toBe('one two');
  });

  it('leaves the agent version alone when the question was not answered (R13)', async () => {
    const { unmount } = await openConflict();
    unmount();
    await advance(AUTOSAVE_MS * 2);

    expect(server.saves).toEqual([]);
    expect(server.files['/a.txt']).toBe('agent');
  });
});

describe('a card that arrives while unsaved text waits for an answer', () => {
  it('is reported from the notification on, until the user has answered (R14)', async () => {
    await openForEditing();
    type('mine');
    expect(onConflictChange).not.toHaveBeenCalledWith(true);

    const read = gate();
    server.readGate = read.wait;
    await act(async () => server.agentWrites('agent'));
    expect(onConflictChange).toHaveBeenLastCalledWith(true);

    read.open();
    await advance(0);
    fireEvent.click(screen.getByText(LABEL.keepMine));
    await advance(0);
    expect(onConflictChange).toHaveBeenLastCalledWith(false);
  });

  it('is reported as over when the viewer goes away (R14)', async () => {
    const { unmount } = await openConflict();
    unmount();

    expect(onConflictChange).toHaveBeenLastCalledWith(false);
  });

  it('does not open its file or its source, but a request by the user does (R14)', () => {
    const { result } = renderHook(() => useFileExplorerController({ activeSourceId: 'sbx' }));
    act(() => result.current.setConflictOpen(true));

    act(() => result.current.requestFile('other', '/b.txt', { reveal: false }));
    act(() => result.current.requestFolder('other', '/dir', { reveal: false }));
    expect(result.current.requestedFile).toBeNull();
    expect(result.current.activeSourceId).toBe('sbx');

    act(() => result.current.requestFile('sbx', '/b.txt'));
    expect(result.current.requestedFile?.absolutePath).toBe('/b.txt');

    act(() => result.current.setConflictOpen(false));
    act(() => result.current.requestFile('sbx', '/c.txt', { reveal: false }));
    expect(result.current.requestedFile?.absolutePath).toBe('/c.txt');
  });
});
